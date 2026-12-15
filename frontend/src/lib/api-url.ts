const DEFAULT_API_V1_BASE_URL = 'http://localhost:4000/api/v1';

/**
 * Normalizes a backend API base URL so it always points to the `/api/v1` prefix
 * without a trailing slash (e.g. `https://api.example.com` -> `https://api.example.com/api/v1`).
 */
export function normalizeApiV1BaseUrl(
  rawUrl?: string | null,
  fallback: string = DEFAULT_API_V1_BASE_URL,
): string {
  const candidate = (rawUrl ?? '').trim() || fallback;
  const trimmed = candidate.replace(/\/+$/, '');

  if (trimmed.endsWith('/api/v1')) {
    return trimmed;
  }

  return `${trimmed}/api/v1`;
}

/**
 * Resolves the normalized `/api/v1` backend base URL for server-side fetches
 * (Next.js Server Components, Route Handlers, SSR data loaders).
 */
export function getServerApiBaseUrl(): string {
  return normalizeApiV1BaseUrl(process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL);
}

/**
 * Resolves the normalized `/api/v1` backend base URL for browser fetches that call
 * the backend directly (e.g. public marketing forms).
 */
export function getPublicApiBaseUrl(): string {
  return normalizeApiV1BaseUrl(process.env.NEXT_PUBLIC_API_URL);
}

/**
 * Extracts exact HTTP(S) and matching WS(S) origins from a configured API URL
 * for use in CSP `connect-src`. Returns an empty array for missing, non-HTTP(S),
 * or wildcard inputs to prevent weakening Content-Security-Policy.
 */
export function getApiConnectOrigins(rawUrl?: string | null): string[] {
  const value = (rawUrl ?? '').trim();
  if (!value || value.includes('*')) {
    return [];
  }

  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return [];
    }

    const wsProtocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    return [parsed.origin, `${wsProtocol}//${parsed.host}`];
  } catch {
    return [];
  }
}
