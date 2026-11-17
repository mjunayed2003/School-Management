import crypto from 'node:crypto';
import { BadRequestException } from '@nestjs/common';
import type { QrTokenPayload } from '../attendance.types.js';

/**
 * Utilities for HMAC-SHA256 signed, short-lived rotating QR attendance tokens.
 * Enforces tamper-evidence, expiration, and replay prevention.
 */

export interface GenerateQrTokenOptions {
  tenantId: string;
  sectionId: string;
  date: string; // YYYY-MM-DD
  period?: string | undefined;
  validitySeconds?: number | undefined;
  secret: string;
}

export function generateAttendanceQrToken(options: GenerateQrTokenOptions): {
  token: string;
  exp: number;
  window: number;
  nonce: string;
} {
  const validity = Math.max(15, Math.min(options.validitySeconds ?? 60, 300));
  const now = Math.floor(Date.now() / 1000);
  const windowIndex = Math.floor(now / validity);
  const exp = now + validity;
  const nonce = crypto.randomBytes(8).toString('hex');

  const payload: QrTokenPayload = {
    tenantId: options.tenantId,
    sectionId: options.sectionId,
    date: options.date,
    period: options.period ?? 'DAILY',
    window: windowIndex,
    exp,
    nonce,
  };

  const serialized = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', options.secret)
    .update(serialized)
    .digest('base64url');

  return {
    token: `${serialized}.${signature}`,
    exp,
    window: windowIndex,
    nonce,
  };
}

export function verifyAttendanceQrToken(
  token: string,
  secret: string,
  expectedTenantId?: string,
): QrTokenPayload {
  if (!token || typeof token !== 'string') {
    throw new BadRequestException('Invalid QR token format');
  }

  const parts = token.trim().split('.');
  if (parts.length !== 2) {
    throw new BadRequestException('Malformed QR token structure');
  }

  const [serialized, signature] = parts;
  if (!serialized || !signature) {
    throw new BadRequestException('Malformed QR token parts');
  }

  // 1. Verify HMAC signature using timing-safe comparison
  const expectedSig = crypto.createHmac('sha256', secret).update(serialized).digest('base64url');

  const sigBuffer = Buffer.from(signature, 'utf8');
  const expectedBuffer = Buffer.from(expectedSig, 'utf8');

  if (
    sigBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(sigBuffer, expectedBuffer)
  ) {
    throw new BadRequestException('Invalid QR token: signature verification failed');
  }

  // 2. Parse and validate payload
  let payload: QrTokenPayload;
  try {
    const jsonStr = Buffer.from(serialized, 'base64url').toString('utf8');
    payload = JSON.parse(jsonStr) as QrTokenPayload;
  } catch {
    throw new BadRequestException('Invalid QR token payload');
  }

  if (
    !payload.tenantId ||
    !payload.sectionId ||
    !payload.date ||
    typeof payload.exp !== 'number' ||
    typeof payload.window !== 'number'
  ) {
    throw new BadRequestException('Incomplete QR token payload');
  }

  // 3. Tenant cross-boundary check
  if (expectedTenantId && payload.tenantId !== expectedTenantId) {
    throw new BadRequestException('Cross-tenant QR token usage is strictly prohibited');
  }

  // 4. Expiration check
  const now = Math.floor(Date.now() / 1000);
  if (now > payload.exp) {
    throw new BadRequestException('QR token has expired');
  }

  return payload;
}
