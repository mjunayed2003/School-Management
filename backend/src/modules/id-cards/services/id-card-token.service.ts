import { Inject, Injectable } from '@nestjs/common';
import crypto from 'node:crypto';
import { ConfigService } from '../../../core/config/config.service.js';
import type { IdCardTokenPayload } from '../id-card.types.js';

@Injectable()
export class IdCardTokenService {
  private readonly hmacSecret: string;

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {
    // Derive secret strictly from validated app config (never fallback to a hardcoded literal)
    const configuredSecret = this.config.get('jwtAccessSecret')?.unwrap();
    if (!configuredSecret) {
      throw new Error('JWT_ACCESS_SECRET must be configured for ID card token signing');
    }
    this.hmacSecret = configuredSecret;
  }

  /**
   * Generates a signed, opaque token for an ID card.
   * Contains ZERO personal data (only cardId, tenantId, exp, and random nonce).
   */
  generateOpaqueToken(cardId: string, tenantId: string, expiryDate: Date): string {
    const payload: IdCardTokenPayload = {
      cardId,
      tenantId,
      expiresAt: Math.floor(expiryDate.getTime() / 1000),
      nonce: crypto.randomBytes(8).toString('hex'),
    };

    const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = crypto
      .createHmac('sha256', this.hmacSecret)
      .update(payloadB64)
      .digest('base64url');

    return `${payloadB64}.${signature}`;
  }

  /**
   * Verifies the cryptographic signature and expiration of an opaque token.
   * Uses constant-time comparison to prevent timing side-channel attacks.
   */
  verifyOpaqueToken(token: string): IdCardTokenPayload | null {
    if (!token || typeof token !== 'string') {
      return null;
    }

    const parts = token.split('.');
    if (parts.length !== 2) {
      return null;
    }

    const [payloadB64, signature] = parts;
    if (!payloadB64 || !signature) {
      return null;
    }

    // Recompute signature
    const expectedSignature = crypto
      .createHmac('sha256', this.hmacSecret)
      .update(payloadB64)
      .digest('base64url');

    // Constant-time comparison
    const sigBuffer = Buffer.from(signature);
    const expectedSigBuffer = Buffer.from(expectedSignature);

    if (
      sigBuffer.length !== expectedSigBuffer.length ||
      !crypto.timingSafeEqual(sigBuffer, expectedSigBuffer)
    ) {
      return null;
    }

    try {
      const decodedJson = Buffer.from(payloadB64, 'base64url').toString('utf8');
      const payload = JSON.parse(decodedJson) as IdCardTokenPayload;

      // Validate required fields
      if (!payload.cardId || !payload.tenantId || typeof payload.expiresAt !== 'number') {
        return null;
      }

      // Check expiration
      const nowSeconds = Math.floor(Date.now() / 1000);
      if (payload.expiresAt < nowSeconds) {
        return null;
      }

      return payload;
    } catch {
      return null;
    }
  }
}
