import crypto from 'node:crypto';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import jwt from 'jsonwebtoken';
import { ConfigService } from '../../core/config/config.service.js';
import { TOKEN_LIFETIMES } from './auth.constants.js';

export interface AccessTokenPayload {
  userId: string;
  tenantId: string;
  userType: string;
  sessionId: string;
  mfaVerified?: boolean;
  twoFactorPending?: boolean;
  twoFactorSetupRequired?: boolean;
  [key: string]: unknown;
}

export interface GeneratedOpaqueToken {
  token: string;
  hash: string;
}

@Injectable()
export class TokenService {
  private readonly accessSecret: string;

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {
    this.accessSecret = this.config.get('jwtAccessSecret').unwrap();
  }

  /**
   * Generates a signed JWT token containing minimal claims.
   * Supports both full session tokens (15m) and short-lived 2FA pending tokens (5m).
   */
  generateAccessToken(
    payload: {
      userId: string;
      tenantId: string;
      userType: string;
      sessionId: string;
      mfaVerified?: boolean;
      twoFactorPending?: boolean;
      twoFactorSetupRequired?: boolean;
      isImpersonating?: boolean;
      impersonatedBy?: string;
      impersonationReason?: string;
      impersonationSessionId?: string;
      isReadOnly?: boolean;
    },
    expiresInSeconds: number = TOKEN_LIFETIMES.ACCESS_TOKEN_SECONDS,
  ): string {
    const claims = {
      userId: payload.userId,
      tenantId: payload.tenantId,
      userType: payload.userType,
      sessionId: payload.sessionId,
      mfaVerified: payload.mfaVerified ?? false,
      twoFactorPending: payload.twoFactorPending ?? false,
      twoFactorSetupRequired: payload.twoFactorSetupRequired ?? false,
      isImpersonating: payload.isImpersonating ?? false,
      impersonatedBy: payload.impersonatedBy,
      impersonationReason: payload.impersonationReason,
      impersonationSessionId: payload.impersonationSessionId,
      isReadOnly: payload.isReadOnly,
    };

    return jwt.sign(claims, this.accessSecret, {
      algorithm: 'HS256',
      expiresIn: expiresInSeconds,
    });
  }

  /**
   * Verifies and decodes a JWT access token.
   * Rejects expired, tampered, or malformed tokens.
   */
  verifyAccessToken(token: string): AccessTokenPayload {
    try {
      const decoded = jwt.verify(token, this.accessSecret, {
        algorithms: ['HS256'],
      }) as AccessTokenPayload;

      if (!decoded.userId || !decoded.tenantId) {
        throw new UnauthorizedException('Invalid access token payload structure');
      }

      return decoded;
    } catch (err: unknown) {
      if (err instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedException('Access token has expired');
      }
      if (err instanceof jwt.JsonWebTokenError) {
        throw new UnauthorizedException('Invalid or tampered access token');
      }
      throw new UnauthorizedException('Authentication token verification failed');
    }
  }

  /**
   * Generates a cryptographically strong random opaque token and its SHA-256 hash.
   * The plain token is sent to the client once (e.g. in cookie or email link),
   * while only the SHA-256 hash is persisted in the database.
   */
  generateOpaqueToken(byteLength = 32): GeneratedOpaqueToken {
    const token = crypto.randomBytes(byteLength).toString('hex');
    const hash = this.hashToken(token);
    return { token, hash };
  }

  /**
   * Computes a SHA-256 hex digest of a token for lookup and validation.
   */
  hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}
