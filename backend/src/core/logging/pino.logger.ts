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

function colorizeHttp(message: string): string {
  let res = message.replace(/^-->/, '\x1b[36m-->\x1b[39m').replace(/^<--/, '\x1b[35m<--\x1b[39m');

  res = res
    .replace(/\bGET\b/, '\x1b[36mGET\x1b[39m')
    .replace(/\bPOST\b/, '\x1b[32mPOST\x1b[39m')
    .replace(/\bPUT\b/, '\x1b[33mPUT\x1b[39m')
    .replace(/\bPATCH\b/, '\x1b[33mPATCH\x1b[39m')
    .replace(/\bDELETE\b/, '\x1b[31mDELETE\x1b[39m');

  res = res.replace(/\b([1-5]\d{2})\b/, (_m, code) => {
    const num = Number(code);
    if (num >= 500) return `\x1b[31m${code}\x1b[39m`;
    if (num >= 400) return `\x1b[33m${code}\x1b[39m`;
    if (num >= 300) return `\x1b[36m${code}\x1b[39m`;
    return `\x1b[32m${code}\x1b[39m`;
  });

  return res;
}

export function createDevStream() {
  return {
    write(str: string): void {
      try {
        const data = JSON.parse(str);
        const level = (data.level as number) ?? 30;
        let context = data.context as string | undefined;
        let msg = (data.msg ?? '') as string;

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

        if (!msg && data.method && data.url) {
          msg = `<-- ${data.method} ${data.url} ${data.statusCode ?? ''}`;
        }

        const pid = process.pid;
        const time = new Date().toLocaleTimeString();
        let levelTag = '\x1b[32m    LOG\x1b[39m';
        if (level === 40) levelTag = '\x1b[33m   WARN\x1b[39m';
        if (level >= 50) levelTag = '\x1b[31m  ERROR\x1b[39m';
        if (level === 20) levelTag = '\x1b[36m  DEBUG\x1b[39m';

        let formattedMsg = msg;
        if (context === 'HTTP') {
          formattedMsg = colorizeHttp(formattedMsg);
        }

        const ctx = context ? `\x1b[33m[${context}]\x1b[39m ` : '';
        if (data.responseTime !== undefined && !formattedMsg.includes('ms')) {
          formattedMsg += ` - ${data.responseTime}ms`;
        }
        if (data.err && typeof data.err === 'string') {
          formattedMsg += ` - ${data.err}`;
        } else if (data.err && typeof data.err === 'object' && 'message' in data.err) {
          formattedMsg += ` - ${(data.err as { message: string }).message}`;
        }

        let stackOutput = '';
        if (data.error && typeof data.error === 'string') {
          formattedMsg += ` | ${data.error}`;
        } else if (data.error && typeof data.error === 'object') {
          const errObj = data.error as { name?: string; message?: string; stack?: string };
          const errLabel = [errObj.name, errObj.message].filter(Boolean).join(': ');
          if (errLabel) {
            formattedMsg += ` | ${errLabel}`;
          }
          if (level >= 50 && typeof errObj.stack === 'string' && errObj.stack.trim() !== '') {
            stackOutput = `\n${errObj.stack}\n`;
          }
        }

        process.stdout.write(
          `\x1b[32m[Nest]\x1b[39m \x1b[32m${pid}\x1b[39m  - ${time} ${levelTag} ${ctx}${formattedMsg}\n${stackOutput}`,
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
  const usePrettyLogs = (isDev || process.env.LOG_PRETTY === 'true') && !isTest;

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

  if (usePrettyLogs) {
    return pino(baseOptions, createDevStream());
  }

  return pino(baseOptions);
}

export const appLogger = createPinoLogger();
