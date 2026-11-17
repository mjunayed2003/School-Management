import { describe, it, expect } from 'vitest';
import { buildCspHeader, buildSecurityHeaders, middleware } from '../middleware.js';
import { NextRequest } from 'next/server';

describe('CSP and Security Headers', () => {
  it('builds strict nonce-based CSP without unsafe-inline or unsafe-eval in scripts', () => {
    const nonce = 'dGVzdC1ub25jZQ==';
    const csp = buildCspHeader({ nonce, isDev: false });

    // Must be nonce-based
    expect(csp).toContain(`'nonce-${nonce}'`);
    expect(csp).toContain(`'strict-dynamic'`);

    // Must NOT contain unsafe-eval or unsafe-inline in script-src
    expect(csp).not.toContain(`'unsafe-eval'`);
    expect(csp).toContain(`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`);

    // Must contain clickjacking protection and default-src 'self'
    expect(csp).toContain(`default-src 'self'`);
    expect(csp).toContain(`frame-ancestors 'none'`);
    expect(csp).toContain(`base-uri 'self'`);
    expect(csp).toContain(`form-action 'self'`);
    expect(csp).toContain(`object-src 'none'`);
    expect(csp).toContain(`upgrade-insecure-requests`);
  });

  it('includes all mandatory security headers', () => {
    const headers = buildSecurityHeaders('dummy-nonce', false);

    expect(headers['Content-Security-Policy']).toBeDefined();
    expect(headers['Strict-Transport-Security']).toBe(
      'max-age=63072000; includeSubDomains; preload',
    );
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['Permissions-Policy']).toContain('camera=()');
    expect(headers['Permissions-Policy']).toContain('microphone=()');
    expect(headers['Permissions-Policy']).toContain('geolocation=()');
  });

  it('middleware applies security headers and redirects unauthenticated user from protected dashboard', () => {
    const req = new NextRequest('http://localhost:3000/dashboard');
    const res = middleware(req);

    // Should redirect unauthenticated user to login
    expect(res.status).toBe(307);
    const location = res.headers.get('location');
    expect(location).toContain('/login?returnUrl=%2Fdashboard');

    // CSP and security headers must still be attached to responses
    expect(res.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
  });

  it('middleware allows authenticated user to access dashboard', () => {
    const req = new NextRequest('http://localhost:3000/dashboard');
    req.cookies.set('accessToken', 'mock.jwt.token');
    req.cookies.set('auth_role', 'TEACHER');
    const res = middleware(req);

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });
});
