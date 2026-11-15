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
  /phone/i,
  /mobile/i,
  /email/i,
  /authorization/i,
  /cookie/i,
  /recovery_?codes?/i,
  /\bcode\b/i,
];

/**
 * Recursively redacts sensitive keys from any arbitrary object or array.
 */
export function deepRedact<T>(input: T, seen = new WeakSet()): T {
  if (input === null || typeof input !== 'object') {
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
    const isSensitive = SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(key));
    if (isSensitive) {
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
        'birthRegistration',
        '*.birthRegistration',
        'phone',
        '*.phone',
        '*.*.phone',
        'email',
        '*.email',
        '*.*.email',
      ],
      censor: '[REDACTED]',
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    ...options,
  });
}

export const appLogger = createPinoLogger();
