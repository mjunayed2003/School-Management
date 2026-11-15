import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import type { ConfigService } from '../../../core/config/config.service.js';
import { wrapSecret } from '../../../core/config/secret.js';
import { TokenService } from '../token.service.js';

describe('TokenService', () => {
  const mockJwtSecret = 'super-secret-jwt-signing-key-with-over-32-chars!';

  const mockConfigService = {
    get: (key: string) => {
      if (key === 'jwtAccessSecret') {
        return wrapSecret(mockJwtSecret);
      }
      return null;
    },
  } as unknown as ConfigService;

  const tokenService = new TokenService(mockConfigService);

  describe('JWT Access Token Lifecycle', () => {
    it('generates a valid signed JWT access token containing only minimal claims', () => {
      const payload = {
        userId: '11111111-1111-1111-1111-111111111111',
        tenantId: '22222222-2222-2222-2222-222222222222',
        userType: 'USER',
        sessionId: '33333333-3333-3333-3333-333333333333',
      };

      const token = tokenService.generateAccessToken(payload);
      expect(typeof token).toBe('string');

      const verified = tokenService.verifyAccessToken(token);
      expect(verified.userId).toBe(payload.userId);
      expect(verified.tenantId).toBe(payload.tenantId);
      expect(verified.userType).toBe(payload.userType);
      expect(verified.sessionId).toBe(payload.sessionId);
    });

    it('rejects tampered JWT tokens', () => {
      const payload = {
        userId: '11111111-1111-1111-1111-111111111111',
        tenantId: '22222222-2222-2222-2222-222222222222',
        userType: 'USER',
        sessionId: '33333333-3333-3333-3333-333333333333',
      };

      const token = tokenService.generateAccessToken(payload);
      // Tamper signature by altering last 4 characters
      const tamperedToken = token.slice(0, -4) + 'zzzz';

      expect(() => tokenService.verifyAccessToken(tamperedToken)).toThrowError(
        'Invalid or tampered access token',
      );
    });

    it('rejects expired JWT tokens', () => {
      const expiredToken = jwt.sign(
        {
          userId: '11111111-1111-1111-1111-111111111111',
          tenantId: '22222222-2222-2222-2222-222222222222',
          sessionId: '33333333-3333-3333-3333-333333333333',
        },
        mockJwtSecret,
        {
          algorithm: 'HS256',
          expiresIn: '-10s', // expired in the past
        },
      );

      expect(() => tokenService.verifyAccessToken(expiredToken)).toThrowError(
        'Access token has expired',
      );
    });
  });

  describe('Opaque Random Tokens', () => {
    it('generates random opaque tokens with corresponding SHA-256 hashes', () => {
      const { token, hash } = tokenService.generateOpaqueToken(32);

      expect(token).toHaveLength(64); // 32 bytes hex = 64 characters
      expect(hash).toHaveLength(64); // SHA-256 hex = 64 characters
      expect(tokenService.hashToken(token)).toBe(hash);

      // Verify two generated tokens are cryptographically distinct
      const second = tokenService.generateOpaqueToken(32);
      expect(token).not.toBe(second.token);
      expect(hash).not.toBe(second.hash);
    });
  });
});
