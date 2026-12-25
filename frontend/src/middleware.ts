import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getApiConnectOrigins } from '@/lib/api-url';
import { getPlatformOrigin, getTenantHost, parseHost } from '@/lib/host-config';

export interface CspOptions {
  nonce: string;
  isDev?: boolean;
}

/**
 * Builds a strict, nonce-based Content-Security-Policy header.
 * Disallows unsafe-inline and unsafe-eval.
 */
export function buildCspHeader({ nonce, isDev = false }: CspOptions): string {
  const apiConnectSources = getApiConnectOrigins(process.env.NEXT_PUBLIC_API_URL).join(' ');

  if (isDev) {
    const devConnectSrc =
      `'self' http://localhost:* ws://localhost:* http://127.0.0.1:* ws://127.0.0.1:* ${apiConnectSources}`.trim();
    return [
      `default-src 'self'`,
      `script-src 'self' 'unsafe-inline' 'unsafe-eval' https: http:`,
      `style-src 'self' 'unsafe-inline'`,
      `img-src 'self' blob: data:`,
      `font-src 'self' data:`,
      `object-src 'none'`,
      `base-uri 'self'`,
      `form-action 'self'`,
      `frame-src 'self' https://www.google.com https://maps.google.com`,
      `frame-ancestors 'none'`,
      `connect-src ${devConnectSrc}`,
    ].join('; ');
  }

  const scriptSrc = `'self' 'nonce-${nonce}' 'strict-dynamic'`;
  const styleSrc = `'self' 'nonce-${nonce}'`;

  // Strictly constrain connect-src to self and configured backend origin (http/https + ws/wss); never allow wildcard https://*
  const connectSrc = `'self' ${apiConnectSources}`.trim();

  const directives = [
    `default-src 'self'`,
    `script-src ${scriptSrc}`,
    `style-src ${styleSrc}`,
    `img-src 'self' blob: data:`,
    `font-src 'self'`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-src 'self' https://www.google.com https://maps.google.com`,
    `frame-ancestors 'none'`,
    `connect-src ${connectSrc}`,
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
  const rawHost = request.headers.get('host') || request.nextUrl.host || 'localhost:3000';
  const isDev =
    process.env.NODE_ENV !== 'production' ||
    rawHost.includes('localhost') ||
    rawHost.includes('127.0.0.1');
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const securityHeaders = buildSecurityHeaders(nonce, isDev);

  // Ensure CSRF double-submit token exists for state-changing requests
  const existingCsrfToken = request.cookies.get('csrf_token')?.value;
  const newCsrfToken = existingCsrfToken ? null : crypto.randomUUID();

  // Helper to attach security headers and CSRF cookie to any response
  const isSensitiveRoute =
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/portal') ||
    pathname.startsWith('/platform') ||
    pathname.startsWith('/admissions/status') ||
    pathname.startsWith('/2fa') ||
    pathname.startsWith('/account');

  const applyHeaders = (res: NextResponse) => {
    for (const [key, value] of Object.entries(securityHeaders)) {
      res.headers.set(key, value);
    }
    if (isSensitiveRoute) {
      res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.headers.set('Pragma', 'no-cache');
      res.headers.set('Expires', '0');
    }
    if (newCsrfToken) {
      res.cookies.set('csrf_token', newCsrfToken, {
        path: '/',
        sameSite: 'strict',
        secure: !isDev,
        httpOnly: false, // Double-submit pattern: client reads and passes in X-CSRF-Token header
      });
    }
    return res;
  };

  // 1. Host Verification & Routing
  const hostInfo = parseHost(rawHost);

  // Unknown / unverified hosts receive safe 404
  if (!hostInfo.isKnown) {
    return applyHeaders(new NextResponse('Host not recognized', { status: 404 }));
  }

  // Marketing-only routes redirected away from tenant subdomains to base domain
  const isMarketingOnlyRoute =
    pathname === '/pricing' ||
    pathname === '/features' ||
    pathname === '/institutions' ||
    pathname === '/apply' ||
    pathname === '/demo' ||
    pathname === '/find-institution';

  if (hostInfo.hostType === 'tenant' && isMarketingOnlyRoute) {
    const isLocalhost = hostInfo.hostName.endsWith('.localhost');
    const port = request.nextUrl.port ? `:${request.nextUrl.port}` : ':3000';
    const baseOrigin = getPlatformOrigin(isLocalhost, port);
    return applyHeaders(NextResponse.redirect(new URL(pathname, baseOrigin)));
  }

  // Read auth tokens from httpOnly cookies (never storage)
  // Supports both snake_case (standard backend AUTH_COOKIES) and camelCase
  const accessToken =
    request.cookies.get('access_token')?.value ||
    request.cookies.get('accessToken')?.value ||
    request.cookies.get('sc_plat_access_token')?.value;
  const refreshToken =
    request.cookies.get('refresh_token')?.value ||
    request.cookies.get('refreshToken')?.value ||
    request.cookies.get('sc_plat_refresh_token')?.value;
  const sessionId =
    request.cookies.get('session_id')?.value || request.cookies.get('sessionId')?.value;
  const userRole = request.cookies.get('auth_role')?.value;
  const platformToken = request.cookies.get('platform_token')?.value;

  const isPlatformAuthenticated = Boolean(
    platformToken ||
    request.cookies.get('sc_plat_access_token')?.value ||
    (accessToken && userRole === 'SUPER_ADMIN'),
  );
  const isAuthenticated = Boolean(
    accessToken || refreshToken || sessionId || platformToken || isPlatformAuthenticated,
  );

  // 2. Route Access Checks
  const isPlatformLogin = pathname === '/platform/login';
  const isPlatformRoute = pathname.startsWith('/platform');
  const isDashboardRoute = pathname.startsWith('/dashboard');
  const isPortalRoute = pathname.startsWith('/portal');
  const isAuthRoute = pathname === '/login' || pathname === '/reset';

  // Base domain direct navigation to /login (without returnUrl) redirects to find-institution
  if (
    hostInfo.hostType === 'marketing' &&
    pathname === '/login' &&
    !request.nextUrl.searchParams.get('returnUrl') &&
    !isAuthenticated
  ) {
    const tenantParam = request.nextUrl.searchParams.get('tenant');
    if (tenantParam) {
      const isLocalhost =
        hostInfo.hostName.endsWith('.localhost') ||
        hostInfo.hostName === 'localhost' ||
        hostInfo.hostName === '127.0.0.1';
      const port = request.nextUrl.port ? `:${request.nextUrl.port}` : '';
      const targetHost = getTenantHost(tenantParam, isLocalhost, port);
      const protocol = isLocalhost ? 'http' : 'https';
      return applyHeaders(NextResponse.redirect(`${protocol}://${targetHost}/login`));
    }
    return applyHeaders(NextResponse.redirect(new URL('/find-institution', request.url)));
  }

  // Platform route checks (isolated console)
  const isSessionExpired = request.nextUrl.searchParams.has('session_expired');

  if (isPlatformLogin) {
    if (isSessionExpired) {
      const requestHeaders = new Headers(request.headers);
      requestHeaders.set('x-nonce', nonce);
      requestHeaders.set('Content-Security-Policy', securityHeaders['Content-Security-Policy']);
      requestHeaders.set('x-host-type', hostInfo.hostType);
      requestHeaders.set('x-tenant-host', rawHost);
      const res = NextResponse.next({
        request: { headers: requestHeaders },
      });
      res.cookies.delete('sc_plat_access_token');
      res.cookies.delete('sc_plat_refresh_token');
      res.cookies.delete('platform_token');
      res.cookies.delete('access_token');
      res.cookies.delete('accessToken');
      res.cookies.delete('refresh_token');
      res.cookies.delete('refreshToken');
      res.cookies.delete('auth_role');
      res.cookies.delete('session_id');
      res.cookies.delete('sessionId');
      return applyHeaders(res);
    }
    if (isPlatformAuthenticated) {
      return applyHeaders(NextResponse.redirect(new URL('/platform', request.url)));
    }
    // Allow access to /platform/login
  } else if (isPlatformRoute) {
    if (!isPlatformAuthenticated) {
      const platformLoginUrl = new URL('/platform/login', request.url);
      platformLoginUrl.searchParams.set('returnUrl', pathname);
      return applyHeaders(NextResponse.redirect(platformLoginUrl));
    }
    if (userRole && userRole !== 'SUPER_ADMIN') {
      return applyHeaders(NextResponse.redirect(new URL('/dashboard', request.url)));
    }
  }

  // Redirect unauthenticated users from other protected route groups
  if (!isAuthenticated && (isDashboardRoute || isPortalRoute)) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('returnUrl', pathname);
    return applyHeaders(NextResponse.redirect(loginUrl));
  }

  // Prepare Request Headers with Nonce & Host Routing context so every NextResponse.next() gets the CSP nonce
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', securityHeaders['Content-Security-Policy']);
  requestHeaders.set('x-host-type', hostInfo.hostType);
  requestHeaders.set('x-tenant-host', rawHost);
  if (hostInfo.subdomain) {
    requestHeaders.set('x-tenant-subdomain', hostInfo.subdomain);
  }

  // If session expired flag is present on auth pages, clear stale cookies and allow login page display
  if (isAuthRoute && isSessionExpired) {
    const res = NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
    res.cookies.delete('access_token');
    res.cookies.delete('accessToken');
    res.cookies.delete('refresh_token');
    res.cookies.delete('refreshToken');
    res.cookies.delete('sc_plat_access_token');
    res.cookies.delete('sc_plat_refresh_token');
    res.cookies.delete('auth_role');
    res.cookies.delete('platform_token');
    res.cookies.delete('session_id');
    res.cookies.delete('sessionId');
    return applyHeaders(res);
  }

  // Allow passwordless one-click role switching strictly on the dedicated `demo` sandbox subdomain
  const ALLOWED_DEMO_ROLES = new Set(['PRINCIPAL', 'TEACHER', 'ACCOUNTANT', 'GUARDIAN']);
  const requestedDemoRole = request.nextUrl.searchParams.get('demoRole')?.toUpperCase() || '';
  const isDemoRoleSwitch =
    hostInfo.hostType === 'tenant' &&
    hostInfo.subdomain === 'demo' &&
    pathname === '/login' &&
    ALLOWED_DEMO_ROLES.has(requestedDemoRole);

  // Redirect authenticated users away from public auth pages
  if (isAuthenticated && isAuthRoute && !isDemoRoleSwitch) {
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

  // 3. Pass through with Nonce & Host Routing context
  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  return applyHeaders(response);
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
