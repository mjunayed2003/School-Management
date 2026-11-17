import crypto from 'node:crypto';
import { BadRequestException } from '@nestjs/common';

export interface ResultVerificationPayload {
  tenantId: string;
  examResultId: string;
  verificationCode: string;
}

/**
 * Generates an HMAC-SHA256 signature for the given result verification parameters.
 */
export function signResultVerification(payload: ResultVerificationPayload, secret: string): string {
  const data = `${payload.tenantId}:${payload.examResultId}:${payload.verificationCode}`;
  return crypto.createHmac('sha256', secret).update(data).digest('base64url');
}

/**
 * Validates a verification signature against the expected payload in constant time.
 * Throws BadRequestException on mismatch or tampering.
 */
export function verifyResultSignature(
  payload: ResultVerificationPayload,
  signature: string,
  secret: string,
): boolean {
  if (!signature || typeof signature !== 'string') {
    throw new BadRequestException('Verification signature is required');
  }

  const expectedSig = signResultVerification(payload, secret);
  const sigBuffer = Buffer.from(signature, 'utf8');
  const expectedBuffer = Buffer.from(expectedSig, 'utf8');

  if (
    sigBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(sigBuffer, expectedBuffer)
  ) {
    throw new BadRequestException('Invalid or tampered verification signature');
  }

  return true;
}

/**
 * Generates a high-entropy random verification code (128-bit).
 */
export function generateVerificationCode(): string {
  return `vrf_${crypto.randomBytes(16).toString('hex')}`;
}
