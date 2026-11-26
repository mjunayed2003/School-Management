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

export const IGNORED_CONTEXTS = new Set(['RouterExplorer', 'RoutesResolver', 'InstanceLoader']);

export function createDevStream() {
  return {
    write(str: string): void {
      try {
        const data = JSON.parse(str);
        const level = (data.level as number) ?? 30;
        let context = data.context as string | undefined;
        const msg = (data.msg ?? '') as string;

        // Skip ignored contexts in development
        if (context && IGNORED_CONTEXTS.has(context)) {
          return;
        }

        // Skip noisy static assets like favicon
        if (data.req?.url === '/favicon.ico' || msg.includes('/favicon.ico')) {
          return;
        }

        // Infer HTTP context if request object is present
        if (!context && (data.req || data.res)) {
          context = 'HTTP';
        }

        const pid = process.pid;
        const time = new Date().toLocaleString();
        let levelTag = '\x1b[32m    LOG\x1b[39m';
        if (level === 40) levelTag = '\x1b[33m   WARN\x1b[39m';
        if (level >= 50) levelTag = '\x1b[31m  ERROR\x1b[39m';
        if (level === 20) levelTag = '\x1b[36m  DEBUG\x1b[39m';

        const ctx = context ? `\x1b[33m[${context}]\x1b[39m ` : '';
        let formattedMsg = msg;
        if (data.responseTime !== undefined) {
          formattedMsg += ` - ${data.responseTime}ms`;
        }
        if (data.err && typeof data.err === 'string') {
          formattedMsg += ` - ${data.err}`;
        } else if (data.err && typeof data.err === 'object' && 'message' in data.err) {
          formattedMsg += ` - ${(data.err as { message: string }).message}`;
        }

        process.stdout.write(
          `\x1b[32m[Nest]\x1b[39m \x1b[32m${pid}\x1b[39m  - ${time} ${levelTag} ${ctx}${formattedMsg}\n`,
        );
      } catch {
        process.stdout.write(str);
      }
    },
  };
}

export function createPinoLogger(options?: LoggerOptions): Logger {
  const isTest = process.env.NODE_ENV === 'test';
  const isDev = process.env.NODE_ENV === 'development' || !process.env.NODE_ENV;

  const baseOptions: LoggerOptions = {
    level: process.env.LOG_LEVEL ?? (isTest ? 'silent' : 'info'),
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
  };

  if (isDev && !isTest) {
    return pino(baseOptions, createDevStream());
  }

  return pino(baseOptions);
}

export const appLogger = createPinoLogger();
