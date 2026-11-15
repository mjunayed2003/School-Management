import { randomUUID } from 'node:crypto';
import pino, { type Logger, type LoggerOptions } from 'pino';

export const SAFE_REQUEST_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;

export const SENSITIVE_KEY_PATTERNS = [
  /password/i,
  /token/i,
  /secret/i,
  /otp/i,
  /nid/i,
  /birth_?registration/i,
  /birth_?reg/i,
  /phone/i,
  /mobile/i,
  /email/i,
  /authorization/i,
  /cookie/i,
  /recovery_?codes?/i,
  /\bcode\b/i,
  /bidx/i,
  /blind_?index/i,
  /ciphertext/i,
];

export const CIPHERTEXT_BUNDLE_REGEX =
  /^v[a-zA-Z0-9_-]+:[0-9a-fA-F]{24}:[0-9a-fA-F]{32}:[0-9a-fA-F]+$/;

/**
 * Recursively redacts sensitive keys from any arbitrary object or array.
 */
export function deepRedact<T>(input: T, seen = new WeakSet()): T {
  if (input === null || typeof input !== 'object') {
    if (typeof input === 'string' && CIPHERTEXT_BUNDLE_REGEX.test(input.trim())) {
      return '[ENCRYPTED_PII]' as unknown as T;
    }
    return input;
  }

  // Prevent circular reference infinite loops
  if (seen.has(input as object)) {
    return '[CIRCULAR]' as unknown as T;
  }
  seen.add(input as object);

  if (Array.isArray(input)) {
    return input.map((item) => deepRedact(item, seen)) as unknown as T;
  }

  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (typeof value === 'string' && CIPHERTEXT_BUNDLE_REGEX.test(value.trim())) {
      result[key] = '[ENCRYPTED_PII]';
    } else if (SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(key))) {
      result[key] = '[REDACTED]';
    } else if (value !== null && typeof value === 'object') {
      result[key] = deepRedact(value, seen);
    } else {
      result[key] = value;
    }
  }

  return result as T;
}

export function validateOrGenerateRequestId(incomingId?: string | string[]): string {
  if (typeof incomingId === 'string' && SAFE_REQUEST_ID_REGEX.test(incomingId)) {
    return incomingId;
  }
  return randomUUID();
}

export function createPinoLogger(options?: LoggerOptions): Logger {
  return pino({
    level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === 'test' ? 'silent' : 'info'),
    formatters: {
      log(object) {
        return deepRedact(object) as Record<string, unknown>;
      },
    },
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'req.headers["set-cookie"]',
        'password',
        '*.password',
        '*.*.password',
        'token',
        '*.token',
        '*.*.token',
        'refreshToken',
        '*.refreshToken',
        'accessToken',
        '*.accessToken',
        'otp',
        '*.otp',
        'nid',
        '*.nid',
        '*.*.nid',
        'nidBidx',
        '*.nidBidx',
        '*.*.nidBidx',
        'nid_bidx',
        '*.nid_bidx',
        '*.*.nid_bidx',
        'birthRegistration',
        '*.birthRegistration',
        'birthRegNo',
        '*.birthRegNo',
        '*.*.birthRegNo',
        'birth_reg_no',
        '*.birth_reg_no',
        '*.*.birth_reg_no',
        'birthRegNoBidx',
        '*.birthRegNoBidx',
        '*.*.birthRegNoBidx',
        'birth_reg_no_bidx',
        '*.birth_reg_no_bidx',
        '*.*.birth_reg_no_bidx',
        'phone',
        '*.phone',
        '*.*.phone',
        'phoneBidx',
        '*.phoneBidx',
        '*.*.phoneBidx',
        'phone_bidx',
        '*.phone_bidx',
        '*.*.phone_bidx',
        'email',
        '*.email',
        '*.*.email',
        'ciphertext',
        '*.ciphertext',
        '*.*.ciphertext',
      ],
      censor: '[REDACTED]',
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    ...options,
  });
}

export const appLogger = createPinoLogger();
