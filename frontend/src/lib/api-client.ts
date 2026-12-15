import type { z } from 'zod';
import { getServerApiBaseUrl } from './api-url';

export interface ApiClientOptions<T = unknown> {
  schema?: z.ZodType<T>;
  timeoutMs?: number;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  skipAuthRefresh?: boolean;
  bypassCache?: boolean;
  cacheTtlMs?: number;
}

export interface ApiErrorResponse {
  statusCode?: number;
  code?: string;
  errorCode?: string;
  message?: string;
  requestId?: string;
  errors?: Array<{ field: string; message: string } | string>;
}

function normalizeValidationErrors(
  rawErrors?: Array<{ field: string; message: string } | string>,
): Array<{ field: string; message: string }> | undefined {
  if (!Array.isArray(rawErrors) || rawErrors.length === 0) {
    return undefined;
  }

  const normalized: Array<{ field: string; message: string }> = [];
  for (const item of rawErrors) {
    if (
      item &&
      typeof item === 'object' &&
      typeof item.field === 'string' &&
      typeof item.message === 'string'
    ) {
      normalized.push({ field: item.field, message: item.message });
    } else if (typeof item === 'string' && item.trim().length > 0) {
      const colonIdx = item.indexOf(':');
      if (colonIdx > 0) {
        normalized.push({
          field: item.slice(0, colonIdx).trim(),
          message: item.slice(colonIdx + 1).trim(),
        });
      } else {
        normalized.push({ field: 'body', message: item.trim() });
      }
    }
  }

  return normalized.length > 0 ? normalized : undefined;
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

// In-memory, session- & host-scoped GET cache (never persisted to localStorage/sessionStorage)
const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 300;
const responseCache = new Map<string, { data: unknown; expiresAt: number; url: string }>();
const inFlightGets = new Map<string, Promise<unknown>>();

const NON_CACHEABLE_URL_SEGMENTS = [
  '/auth/',
  '/sessions',
  '/audit',
  '/public/',
  '/pdf',
  '/download',
  '/export',
  '/reveal',
  'pii',
  'qr-token',
];

const RELATED_MUTATION_INVALIDATIONS: Record<string, string[]> = {
  'academic-structure': ['fee-structure', 'students', 'exams', 'promotion'],
  certificates: ['students', 'promotion'],
  branding: ['cms'],
  inventory: ['assets'],
  assets: ['inventory'],
  students: ['fee-structure', 'certificates', 'admissions'],
};

function getHostScope(): string {
  if (typeof window === 'undefined') return 'server';
  return window.location?.host || 'localhost';
}

function normalizeEndpointPath(url: string): string {
  return url.split('?')[0] || url;
}

function isCacheableGet(url: string, options?: ApiClientOptions<unknown>): boolean {
  if (typeof window === 'undefined') return false;
  if (options?.bypassCache) return false;
  if (options?.cacheTtlMs !== undefined && options.cacheTtlMs <= 0) return false;
  const fullLower = url.toLowerCase();
  // Never cache audited welfare decrypt/reason-coded or sensitive form-fillup reads in heap cache
  if (
    fullLower.includes('reasoncode=') ||
    /\/api(?:\/v1)?\/(?:discipline\/[^/?]+|health-records\/|health\/students\/|counseling\/|form-fillup\/board-registrations\/|form-fillup\/export\/)/.test(
      fullLower,
    )
  ) {
    return false;
  }
  const lower = normalizeEndpointPath(url).toLowerCase();
  return !NON_CACHEABLE_URL_SEGMENTS.some((seg) => lower.includes(seg));
}

function buildCacheKey(url: string): string {
  return `${getHostScope()}::${url}`;
}

function extractModuleSegment(url: string): string | null {
  const path = normalizeEndpointPath(url);
  const match = path.match(/^\/api(?:\/v1)?\/([^/]+)/i);
  return match?.[1]?.toLowerCase() ?? null;
}

export function clearApiCache(prefix?: string): void {
  if (!prefix) {
    responseCache.clear();
    inFlightGets.clear();
    return;
  }

  const normalizedPrefix = prefix.replace(/^\/api\/v1\//, '/api/').toLowerCase();
  const v1Prefix = prefix.startsWith('/api/v1/')
    ? prefix.toLowerCase()
    : prefix.replace(/^\/api\//, '/api/v1/').toLowerCase();

  for (const [key, entry] of responseCache.entries()) {
    const entryLower = entry.url.toLowerCase();
    if (
      entryLower.startsWith(normalizedPrefix) ||
      entryLower.startsWith(v1Prefix) ||
      entryLower.startsWith(prefix.toLowerCase())
    ) {
      responseCache.delete(key);
    }
  }
}

export function invalidateApiCacheForMutation(url: string): void {
  const lower = normalizeEndpointPath(url).toLowerCase();
  if (
    lower.includes('/auth/') ||
    lower.includes('/branches/switch') ||
    lower.includes('/sessions') ||
    lower.includes('/users/me')
  ) {
    clearApiCache();
    return;
  }

  const mod = extractModuleSegment(url);
  if (!mod) {
    clearApiCache();
    return;
  }

  clearApiCache(`/api/v1/${mod}`);
  const related = RELATED_MUTATION_INVALIDATIONS[mod] ?? [];
  for (const dep of related) {
    clearApiCache(`/api/v1/${dep}`);
  }
}

function setCachedResponse(key: string, url: string, data: unknown, ttlMs: number): void {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) {
      responseCache.delete(oldestKey);
    }
  }
  responseCache.set(key, {
    data,
    url,
    expiresAt: Date.now() + ttlMs,
  });
}

export function handleSessionExpired() {
  clearApiCache();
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
  const cacheEligible =
    method === 'GET' && isCacheableGet(url, options as ApiClientOptions<unknown>);
  const cacheKey = cacheEligible ? buildCacheKey(url) : '';

  if (cacheEligible) {
    const cached = responseCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      if (options?.schema) {
        const parsed = options.schema.safeParse(cached.data);
        if (parsed.success) return parsed.data;
      } else {
        return cached.data as T;
      }
    } else if (cached) {
      responseCache.delete(cacheKey);
    }

    const pending = inFlightGets.get(cacheKey);
    if (pending) {
      return pending as Promise<T>;
    }
  }

  const executePromise = executeHttpRequest<T>(url, method, body, options, isRetry).then(
    (result) => {
      if (cacheEligible) {
        setCachedResponse(cacheKey, url, result, options?.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS);
      } else if (method !== 'GET') {
        invalidateApiCacheForMutation(url);
      }
      return result;
    },
  );

  if (cacheEligible) {
    inFlightGets.set(cacheKey, executePromise);
    try {
      return await executePromise;
    } finally {
      if (inFlightGets.get(cacheKey) === executePromise) {
        inFlightGets.delete(cacheKey);
      }
    }
  }

  return executePromise;
}

async function executeHttpRequest<T>(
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
    const base = getServerApiBaseUrl();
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
    const isAuthChallengeEndpoint =
      url.includes('/auth/login') ||
      url.includes('/auth/2fa/verify') ||
      url.includes('/auth/2fa/confirm') ||
      url.includes('/auth/2fa/enroll');

    if (
      !isRetry &&
      !options?.skipAuthRefresh &&
      !url.includes('/auth/refresh') &&
      !isAuthChallengeEndpoint
    ) {
      const refreshed = await executeSilentRefresh();
      if (refreshed) {
        // Retry the original request once
        return executeHttpRequest<T>(url, method, body, options, true);
      }
    }

    // Refresh failed, or this was already a retry, or /auth/refresh itself returned 401:
    // Session is expired. Redirect user to login (never on login/2FA challenge 401s).
    if (!isAuthChallengeEndpoint && !options?.skipAuthRefresh) {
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
    const errorCode = errorData?.errorCode || errorData?.code || `HTTP_${response.status}`;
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
      validationErrors: normalizeValidationErrors(errorData?.errors),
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
