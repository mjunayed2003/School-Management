import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { sanitizeReturnUrl } from '../lib/auth/redirect-validator';
import { buildCspHeader, buildSecurityHeaders, middleware } from '../middleware';
import { NextRequest } from 'next/server';

describe('Adversarial Frontend Security Suite', () => {
  describe('1. Open Redirect Defense (sanitizeReturnUrl)', () => {
    const fallback = '/dashboard';

    it('rejects external absolute URLs with http/https schemes', () => {
      expect(sanitizeReturnUrl('https://evil.com', fallback)).toBe(fallback);
      expect(sanitizeReturnUrl('http://evil.com/phish', fallback)).toBe(fallback);
      expect(sanitizeReturnUrl('HTTPS://EVIL.COM', fallback)).toBe(fallback);
    });

    it('rejects protocol-relative URLs (//attacker.com)', () => {
      expect(sanitizeReturnUrl('//attacker.com', fallback)).toBe(fallback);
      expect(sanitizeReturnUrl('///attacker.com', fallback)).toBe(fallback);
      expect(sanitizeReturnUrl('////attacker.com', fallback)).toBe(fallback);
    });

    it('rejects backslash bypasses (/\\evil.com, \\\\evil.com)', () => {
      expect(sanitizeReturnUrl('/\\evil.com', fallback)).toBe(fallback);
      expect(sanitizeReturnUrl('\\evil.com', fallback)).toBe(fallback);
      expect(sanitizeReturnUrl('/dashboard\\evil.com', fallback)).toBe(fallback);
    });

    it('rejects pseudo-protocols (javascript:, data:, vbscript:)', () => {
      expect(sanitizeReturnUrl('javascript:alert(1)', fallback)).toBe(fallback);
      expect(sanitizeReturnUrl('/javascript:alert(1)', fallback)).toBe(fallback);
      expect(sanitizeReturnUrl('data:text/html,<script>alert(1)</script>', fallback)).toBe(
        fallback,
      );
    });

    it('rejects control characters, newlines, and null bytes', () => {
      expect(sanitizeReturnUrl('/dashboard\r\nSet-Cookie: evil=1', fallback)).toBe(fallback);
      expect(sanitizeReturnUrl('/dashboard\x00evil', fallback)).toBe(fallback);
    });

    it('allows valid local relative paths with optional parameters and anchors', () => {
      expect(sanitizeReturnUrl('/portal', fallback)).toBe('/portal');
      expect(sanitizeReturnUrl('/dashboard/finance?month=2026-11', fallback)).toBe(
        '/dashboard/finance?month=2026-11',
      );
      expect(sanitizeReturnUrl('/portal/attendance#term-1', fallback)).toBe(
        '/portal/attendance#term-1',
      );
      expect(sanitizeReturnUrl('/admissions/status?code=ADM-2026-ABCD', fallback)).toBe(
        '/admissions/status?code=ADM-2026-ABCD',
      );
    });
  });

  describe('2. CSP Hardening & Exfiltration Block', () => {
    it('disallows wildcard https://* in connect-src to block data exfiltration', () => {
      const csp = buildCspHeader({ nonce: 'test-nonce-123', isDev: false });
      expect(csp).not.toContain('https://*');
      expect(csp).toContain("connect-src 'self'");
    });

    it('strictly enforces no unsafe-eval and no unsafe-inline in production script-src', () => {
      const csp = buildCspHeader({ nonce: 'prod-nonce-456', isDev: false });
      expect(csp).not.toContain("'unsafe-inline'");
      expect(csp).not.toContain("'unsafe-eval'");
      expect(csp).toContain("'nonce-prod-nonce-456'");
      expect(csp).toContain("'strict-dynamic'");
    });

    it('enforces clickjacking defense with frame-ancestors none and DENY', () => {
      const csp = buildCspHeader({ nonce: 'nonce-789', isDev: false });
      expect(csp).toContain("frame-ancestors 'none'");

      const headers = buildSecurityHeaders('nonce-789', false);
      expect(headers['X-Frame-Options']).toBe('DENY');
    });
  });

  describe('3. Sensitive Route Cache-Control (bfcache / Shared Terminal PII Leakage)', () => {
    it('forces Cache-Control: no-store on /dashboard routes', () => {
      const req = new NextRequest('http://localhost:3000/dashboard');
      req.cookies.set('accessToken', 'mock.jwt');
      req.cookies.set('auth_role', 'TEACHER');
      const res = middleware(req);

      expect(res.headers.get('Cache-Control')).toBe(
        'no-store, no-cache, must-revalidate, proxy-revalidate',
      );
      expect(res.headers.get('Pragma')).toBe('no-cache');
      expect(res.headers.get('Expires')).toBe('0');
    });

    it('forces Cache-Control: no-store on /portal routes', () => {
      const req = new NextRequest('http://localhost:3000/portal');
      req.cookies.set('accessToken', 'mock.jwt');
      req.cookies.set('auth_role', 'GUARDIAN');
      const res = middleware(req);

      expect(res.headers.get('Cache-Control')).toBe(
        'no-store, no-cache, must-revalidate, proxy-revalidate',
      );
    });

    it('forces Cache-Control: no-store on /platform routes', () => {
      const req = new NextRequest('http://localhost:3000/platform');
      req.cookies.set('platform_token', 'platform.jwt');
      const res = middleware(req);

      expect(res.headers.get('Cache-Control')).toBe(
        'no-store, no-cache, must-revalidate, proxy-revalidate',
      );
    });

    it('forces Cache-Control: no-store on /admissions/status routes', () => {
      const req = new NextRequest('http://localhost:3000/admissions/status');
      const res = middleware(req);

      expect(res.headers.get('Cache-Control')).toBe(
        'no-store, no-cache, must-revalidate, proxy-revalidate',
      );
    });
  });

  describe('4. Service Worker PII Caching Prevention', () => {
    it('service worker script strictly blocks uploads, documents, storage, and student records', () => {
      const swPath = path.resolve(process.cwd(), 'public/sw.js');
      const swContent = fs.readFileSync(swPath, 'utf8');

      // Verify privacy blocklist
      expect(swContent).toContain("url.pathname.startsWith('/uploads')");
      expect(swContent).toContain("url.pathname.startsWith('/documents')");
      expect(swContent).toContain("url.pathname.startsWith('/storage')");
      expect(swContent).toContain("url.pathname.startsWith('/reports')");
      expect(swContent).toContain("url.pathname.startsWith('/students')");
      expect(swContent).toContain("url.pathname.startsWith('/guardians')");

      // Verify it does NOT blindly cache any arbitrary .png / .svg anywhere
      expect(swContent).not.toContain("url.pathname.endsWith('.png')");
      expect(swContent).not.toContain("url.pathname.endsWith('.svg')");
    });
  });

  describe('5. Double-Submit CSRF Cookie Generation', () => {
    it('middleware issues SameSite=Strict csrf_token cookie when none exists', () => {
      const req = new NextRequest('http://localhost:3000/login');
      const res = middleware(req);

      const cookieHeader = res.headers.get('set-cookie');
      expect(cookieHeader).toContain('csrf_token=');
      expect(cookieHeader?.toLowerCase()).toContain('samesite=strict');
    });
  });
});
