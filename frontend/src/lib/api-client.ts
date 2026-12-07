import type { z } from 'zod';

export interface ApiClientOptions<T = unknown> {
  schema?: z.ZodType<T>;
  timeoutMs?: number;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  skipAuthRefresh?: boolean;
}

export interface ApiErrorResponse {
  statusCode?: number;
  code?: string;
  message?: string;
  requestId?: string;
  errors?: Array<{ field: string; message: string }>;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string;
  readonly userMessage: string;
  readonly details?: unknown;
  readonly validationErrors?: Array<{ field: string; message: string }> | undefined;

  constructor({
    status,
    code,
    requestId,
    userMessage,
    details,
    validationErrors,
  }: {
    status: number;
    code: string;
    requestId: string;
    userMessage: string;
    details?: unknown;
    validationErrors?: Array<{ field: string; message: string }> | undefined;
  }) {
    super(userMessage);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.userMessage = userMessage;
    this.details = details;
    this.validationErrors = validationErrors;
    Object.setPrototypeOf(this, ApiClientError.prototype);
  }
}

// Sensitive keys that must NEVER be logged or leaked into telemetry/console
const SENSITIVE_KEYS = new Set([
  'password',
  'currentpassword',
  'newpassword',
  'token',
  'accesstoken',
  'refreshtoken',
  'sessionid',
  'secret',
  'otp',
  'nid',
  'birthregistrationnumber',
  'birthregno',
  'phone',
  'phonenumber',
  'cardnumber',
  'cvv',
  'pin',
]);

/**
 * Redacts sensitive fields from objects before logging.
 */
export function sanitizeForLogging(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'string') {
    // If it looks like a JWT, redact it
    if (/^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+$/.test(obj)) {
      return '[REDACTED_JWT]';
    }
    return obj;
  }
  if (typeof obj !== 'object') return obj;

  if (Array.isArray(obj)) {
    return obj.map(sanitizeForLogging);
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z]/g, '');
    if (SENSITIVE_KEYS.has(normalizedKey)) {
      sanitized[key] = '[REDACTED]';
    } else {
      sanitized[key] = sanitizeForLogging(value);
    }
  }
  return sanitized;
}

/**
 * Retrieves the double-submit CSRF cookie from the document.
 */
function getCsrfTokenFromCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/);
  return match && match[1] ? decodeURIComponent(match[1]) : null;
}

// Mutex promise to handle concurrent 401s without multiple refresh calls
let refreshPromise: Promise<boolean> | null = null;

async function executeSilentRefresh(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const csrfToken = getCsrfTokenFromCookie();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (csrfToken) {
        headers['X-CSRF-Token'] = csrfToken;
      }

      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers,
        body: JSON.stringify({}),
        credentials: 'include', // httpOnly cookie contains refreshToken
      });

      return res.ok;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export function handleSessionExpired() {
  if (typeof window !== 'undefined') {
    // Clear non-httpOnly auth indicators and cookies
    document.cookie =
      'auth_role=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict';
    document.cookie =
      'platform_token=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict';

    try {
      sessionStorage.removeItem('smart_campus_setup_tab');
    } catch {
      // Safe fallback
    }

    window.dispatchEvent(new CustomEvent('auth:session-expired'));
    const currentPath = window.location.pathname;

    // Platform routes redirect to /platform/login, tenant/portal routes redirect to /login
    if (currentPath.startsWith('/platform')) {
      if (currentPath !== '/platform/login') {
        const returnParam = `?returnUrl=${encodeURIComponent(currentPath)}&session_expired=1`;
        window.location.href = `/platform/login${returnParam}`;
      }
      return;
    }

    // Redirect to login preserving current path (do NOT redirect if already on /login)
    if (currentPath === '/login') {
      return;
    }
    const returnParam = `?returnUrl=${encodeURIComponent(currentPath)}&session_expired=1`;
    window.location.href = `/login${returnParam}`;
  }
}

/**
 * Core HTTP Request Execution
 */
async function request<T>(
  url: string,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  body?: unknown,
  options?: ApiClientOptions<T>,
  isRetry = false,
): Promise<T> {
  const timeoutMs = options?.timeoutMs ?? 15000;
  const controller = new AbortController();

  let timeoutTimer: NodeJS.Timeout | null = null;
  if (timeoutMs > 0) {
    timeoutTimer = setTimeout(() => {
      controller.abort(new Error(`Request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  }

  // Handle caller abort signal
  if (options?.signal) {
    options.signal.addEventListener('abort', () => {
      controller.abort(options.signal?.reason);
    });
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options?.headers || {}),
  };

  // State-changing requests enforce CSRF headers and JSON content-type
  if (method !== 'GET') {
    if (!headers['Content-Type'] && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }
    headers['X-Requested-With'] = 'XMLHttpRequest';
    const csrfToken = getCsrfTokenFromCookie();
    if (csrfToken) {
      headers['X-CSRF-Token'] = csrfToken;
    }
  }

  const fetchOptions: RequestInit = {
    method,
    headers,
    credentials: 'include', // Strictly use httpOnly cookies, never localStorage
    signal: controller.signal,
  };

  if (body !== undefined) {
    fetchOptions.body = body instanceof FormData ? body : JSON.stringify(body);
  }

  let resolvedUrl = url;
  if (typeof window === 'undefined' && url.startsWith('/')) {
    const rawTarget =
      process.env.INTERNAL_API_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      'http://localhost:4000/api/v1';
    const base = rawTarget.replace(/\/$/, '');
    if (url.startsWith('/api/v1')) {
      resolvedUrl = `${base}${url.slice(7)}`;
    } else if (url.startsWith('/api')) {
      resolvedUrl = `${base}${url.slice(4)}`;
    } else {
      resolvedUrl = `${base}${url}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(resolvedUrl, fetchOptions);
  } catch (err: unknown) {
    if (timeoutTimer) clearTimeout(timeoutTimer);
    const isTimeout =
      (err as Error)?.name === 'AbortError' || (err as Error)?.message?.includes('timed out');
    const requestId = crypto.randomUUID();

    throw new ApiClientError({
      status: isTimeout ? 408 : 0,
      code: isTimeout ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR',
      requestId,
      userMessage: isTimeout
        ? 'অনুরোধের সময় শেষ হয়ে গেছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
        : 'সার্ভারের সাথে সংযোগ স্থাপন করা সম্ভব হয়নি।',
      details: (err as Error)?.message,
    });
  } finally {
    if (timeoutTimer) clearTimeout(timeoutTimer);
  }

  const requestId = response.headers.get('x-request-id') || crypto.randomUUID();

  // Handle 401 Unauthorized: Silent refresh once
  if (response.status === 401) {
    if (
      !isRetry &&
      !options?.skipAuthRefresh &&
      !url.includes('/auth/refresh') &&
      !url.includes('/auth/login')
    ) {
      const refreshed = await executeSilentRefresh();
      if (refreshed) {
        // Retry the original request once
        return request<T>(url, method, body, options, true);
      }
    }

    // Refresh failed, or this was already a retry, or /auth/refresh itself returned 401:
    // Session is expired. Redirect user to login.
    if (!url.includes('/auth/login') && !options?.skipAuthRefresh) {
      handleSessionExpired();
    }

    throw new ApiClientError({
      status: 401,
      code: 'UNAUTHORIZED',
      requestId,
      userMessage: 'আপনার সেশনের মেয়াদ শেষ হয়ে গেছে। অনুগ্রহ করে আবার লগইন করুন।',
    });
  }

  // Parse response body
  let data: unknown = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    const errorData = data as ApiErrorResponse | null;
    const errorCode = errorData?.code || `HTTP_${response.status}`;
    let userMessage = errorData?.message;

    if (!userMessage) {
      if (response.status === 429) {
        userMessage =
          'অতিরিক্ত অনুরোধ বা ব্যর্থ প্রচেষ্টার কারণে সাময়িকভাবে স্থগিত করা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।';
      } else if (response.status === 401) {
        userMessage = 'ইমেইল/ফোন অথবা পাসওয়ার্ড ভুল হয়েছে।';
      } else if (response.status >= 500) {
        userMessage = 'সার্ভারে সাময়িক সমস্যা হয়েছে। পরে আবার চেষ্টা করুন।';
      } else {
        userMessage = 'অনুরোধটি সম্পন্ন করা যায়নি।';
      }
    } else if (response.status === 429) {
      userMessage =
        'অতিরিক্ত অনুরোধ বা ব্যর্থ প্রচেষ্টার কারণে সাময়িকভাবে স্থগিত করা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।';
    }

    throw new ApiClientError({
      status: response.status,
      code: errorCode,
      requestId,
      userMessage,
      details: sanitizeForLogging(errorData),
      validationErrors: errorData?.errors,
    });
  }

  // Schema validation if Zod schema provided
  if (options?.schema) {
    const parseResult = options.schema.safeParse(data);
    if (!parseResult.success) {
      throw new ApiClientError({
        status: 200,
        code: 'SCHEMA_VALIDATION_ERROR',
        requestId,
        userMessage: 'সার্ভার থেকে প্রাপ্ত তথ্য প্রত্যাশিত ফরম্যাটে নেই।',
        details: parseResult.error.format(),
      });
    }
    return parseResult.data;
  }

  return data as T;
}

export const apiClient = {
  get: <T>(url: string, options?: ApiClientOptions<T>) =>
    request<T>(url, 'GET', undefined, options),
  post: <T>(url: string, body?: unknown, options?: ApiClientOptions<T>) =>
    request<T>(url, 'POST', body, options),
  put: <T>(url: string, body?: unknown, options?: ApiClientOptions<T>) =>
    request<T>(url, 'PUT', body, options),
  patch: <T>(url: string, body?: unknown, options?: ApiClientOptions<T>) =>
    request<T>(url, 'PATCH', body, options),
  delete: <T>(url: string, options?: ApiClientOptions<T>) =>
    request<T>(url, 'DELETE', undefined, options),
};
