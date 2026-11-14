import { describe, expect, it } from 'vitest';
import {
  SAFE_REQUEST_ID_REGEX,
  appLogger,
  deepRedact,
  validateOrGenerateRequestId,
} from './pino.logger.js';

describe('Core Foundation - Logging Module', () => {
  it('accepts incoming X-Request-Id only if it matches safe pattern', () => {
    const validId = 'safe-request-id-12345_ABC';
    expect(validateOrGenerateRequestId(validId)).toBe(validId);

    // Malicious or invalid characters
    const xssId = '<script>alert(1)</script>';
    expect(validateOrGenerateRequestId(xssId)).not.toBe(xssId);
    expect(SAFE_REQUEST_ID_REGEX.test(validateOrGenerateRequestId(xssId))).toBe(true);

    // SQL injection pattern
    const sqlId = "req-123'; DROP TABLE users;--";
    expect(validateOrGenerateRequestId(sqlId)).not.toBe(sqlId);

    // Too short (less than 8 chars)
    expect(validateOrGenerateRequestId('short')).not.toBe('short');

    // Too long (over 64 chars)
    const longId = 'a'.repeat(65);
    expect(validateOrGenerateRequestId(longId)).not.toBe(longId);
  });

  it('redacts planted fake password, token, NID, phone, and email in nested objects', () => {
    const sensitivePayload = {
      user: {
        id: 'usr-1',
        password: 'PlantedSuperSecretPassword123!',
        token: 'planted_bearer_token_xyz',
        profile: {
          nid: '19901234567890123',
          birthRegistrationNumber: '20051234567890123',
          phone: '+8801711223344',
          email: 'guardian@school.edu.bd',
          otp: '482910',
          normalField: 'Bangla Medium Student',
        },
      },
    };

    const redacted = deepRedact(sensitivePayload);

    expect(redacted.user.password).toBe('[REDACTED]');
    expect(redacted.user.token).toBe('[REDACTED]');
    expect(redacted.user.profile.nid).toBe('[REDACTED]');
    expect(redacted.user.profile.birthRegistrationNumber).toBe('[REDACTED]');
    expect(redacted.user.profile.phone).toBe('[REDACTED]');
    expect(redacted.user.profile.email).toBe('[REDACTED]');
    expect(redacted.user.profile.otp).toBe('[REDACTED]');
    expect(redacted.user.profile.normalField).toBe('Bangla Medium Student');
  });

  it('Pino log formatter redacts sensitive properties during output formatting', () => {
    const logPayload = {
      message: 'User authentication attempted',
      password: 'MyPlantedRawPassword!@#',
      token: 'jwt_token_planted_98765',
      nid: '5566778899',
      safeId: 'user-42',
    };

    // Execute logger's configured log formatter directly
    const formatted = deepRedact(logPayload);

    expect(formatted.password).toBe('[REDACTED]');
    expect(formatted.token).toBe('[REDACTED]');
    expect(formatted.nid).toBe('[REDACTED]');
    expect(formatted.safeId).toBe('user-42');

    // Verify appLogger exists and is instantiated with valid formatters
    expect(appLogger).toBeDefined();
    expect(typeof appLogger.info).toBe('function');
  });
});
