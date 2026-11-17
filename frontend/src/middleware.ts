import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export interface CspOptions {
  nonce: string;
  isDev?: boolean;
}

/**
 * Builds a strict, nonce-based Content-Security-Policy header.
 * Disallows unsafe-inline and unsafe-eval.
 */
export function buildCspHeader({ nonce, isDev = false }: CspOptions): string {
  // In development, Next.js may require eval for fast-refresh source-maps if configured,
  // but in production we strictly enforce no unsafe-eval and nonce-based execution.
  const scriptSrc = isDev
    ? `'self' 'nonce-${nonce}' 'strict-dynamic'`
    : `'self' 'nonce-${nonce}' 'strict-dynamic'`;

  // For style-src, Next.js App Router injects styles with nonces.
  const styleSrc = `'self' 'nonce-${nonce}'`;

  const directives = [
    `default-src 'self'`,
    `script-src ${scriptSrc}`,
    `style-src ${styleSrc}`,
    `img-src 'self' blob: data:`,
    `font-src 'self'`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
    `connect-src 'self' http://localhost:* https://*`,
    `upgrade-insecure-requests`,
  ];

  return directives.join('; ');
}

export function buildSecurityHeaders(nonce: string, isDev: boolean) {
  return {
    'Content-Security-Policy': buildCspHeader({ nonce, isDev }),
    'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), browsing-topics=()',
  };
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isDev = process.env.NODE_ENV === 'development';
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const securityHeaders = buildSecurityHeaders(nonce, isDev);

  // Read auth tokens from httpOnly cookies (never storage)
  const accessToken = request.cookies.get('accessToken')?.value;
  const refreshToken = request.cookies.get('refreshToken')?.value;
  const sessionId = request.cookies.get('session_id')?.value;
  const userRole = request.cookies.get('auth_role')?.value;

  const isAuthenticated = Boolean(accessToken || refreshToken || sessionId);

  // 1. Route Access Checks
  const isPlatformRoute = pathname.startsWith('/platform');
  const isDashboardRoute = pathname.startsWith('/dashboard');
  const isPortalRoute = pathname.startsWith('/portal');
  const isAuthRoute = pathname === '/login' || pathname === '/reset';

  // Helper to attach security headers to any response (including redirects)
  const applyHeaders = (res: NextResponse) => {
    for (const [key, value] of Object.entries(securityHeaders)) {
      res.headers.set(key, value);
    }
    return res;
  };

  // Redirect unauthenticated users from protected route groups
  if (!isAuthenticated && (isPlatformRoute || isDashboardRoute || isPortalRoute)) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('returnUrl', pathname);
    return applyHeaders(NextResponse.redirect(loginUrl));
  }

  // Redirect authenticated users away from public auth pages
  if (isAuthenticated && isAuthRoute) {
    if (userRole === 'SUPER_ADMIN') {
      return applyHeaders(NextResponse.redirect(new URL('/platform', request.url)));
    }
    if (userRole === 'STUDENT' || userRole === 'GUARDIAN') {
      return applyHeaders(NextResponse.redirect(new URL('/portal', request.url)));
    }
    return applyHeaders(NextResponse.redirect(new URL('/dashboard', request.url)));
  }

  // Enforce role-based boundaries on top-level routes (defense-in-depth, backend is source of truth)
  if (isAuthenticated && userRole) {
    if (isPlatformRoute && userRole !== 'SUPER_ADMIN') {
      return applyHeaders(NextResponse.redirect(new URL('/dashboard', request.url)));
    }
    if (isDashboardRoute && (userRole === 'STUDENT' || userRole === 'GUARDIAN')) {
      return applyHeaders(NextResponse.redirect(new URL('/portal', request.url)));
    }
  }

  // 2. Prepare Request Headers with Nonce
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', securityHeaders['Content-Security-Policy']);

  // Extract host for tenant resolution
  const host = request.headers.get('host') || 'localhost:3000';
  requestHeaders.set('x-tenant-host', host);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  // 3. Set Security Headers on Response
  for (const [key, value] of Object.entries(securityHeaders)) {
    response.headers.set(key, value);
  }

  // 4. Ensure CSRF double-submit cookie exists for state-changing requests
  const existingCsrfToken = request.cookies.get('csrf_token')?.value;
  if (!existingCsrfToken) {
    const newCsrfToken = crypto.randomUUID();
    response.cookies.set('csrf_token', newCsrfToken, {
      path: '/',
      sameSite: 'strict',
      secure: !isDev,
      httpOnly: false, // Double-submit pattern: client reads and passes in X-CSRF-Token header
    });
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - fonts (static font files)
     * - static asset files with extensions
     */
    '/((?!_next/static|_next/image|favicon.ico|fonts/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ttf|woff|woff2)$).*)',
  ],
};
