/**
 * Strict Redirect Validator & Sanitizer
 *
 * Prevents Open Redirect attacks via `returnUrl` or query parameters.
 * Rejects protocol-relative URLs (`//evil.com`), scheme payloads (`javascript:`, `data:`),
 * backslashes (`/\evil.com`), and non-local paths.
 */

export function sanitizeReturnUrl(
  returnUrl: string | null | undefined,
  fallback = '/dashboard',
): string {
  if (!returnUrl || typeof returnUrl !== 'string') {
    return fallback;
  }

  const trimmed = returnUrl.trim();

  // Reject empty string
  if (trimmed.length === 0) {
    return fallback;
  }

  // Must begin with a single slash
  if (!trimmed.startsWith('/')) {
    return fallback;
  }

  // Reject protocol-relative URLs: //evil.com, ///evil.com
  if (trimmed.startsWith('//')) {
    return fallback;
  }

  // Reject backslashes: /\evil.com, /\\evil.com, etc.
  if (trimmed.includes('\\')) {
    return fallback;
  }

  // Reject ASCII control characters
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    if (code < 32 || code === 127) {
      return fallback;
    }
  }

  // Extract path portion before '?' or '#'
  const pathPart = trimmed.split(/[?#]/)[0] ?? '';

  // Colon in path portion indicates a scheme attempt (e.g., /javascript:... or /http:...)
  if (pathPart.includes(':')) {
    return fallback;
  }

  // Prevent redirect loops back into auth/2FA challenge pages
  const lowerPath = pathPart.toLowerCase();
  if (
    lowerPath === '/login' ||
    lowerPath.startsWith('/login/') ||
    lowerPath === '/2fa' ||
    lowerPath.startsWith('/2fa/') ||
    lowerPath === '/reset' ||
    lowerPath === '/platform/login'
  ) {
    return fallback;
  }

  return trimmed;
}
