import { describe, expect, it } from 'vitest';
import { isAllowedCorsOrigin } from './security.config.js';

describe('isAllowedCorsOrigin', () => {
  const prodPolicy = {
    corsOrigins: ['https://education.softdhara.com'],
    isDev: false,
    platformDomain: 'education.softdhara.com',
    tenantBaseDomain: 'softdhara.com',
  };

  it('allows explicit allowlist origin and platform domain', () => {
    expect(isAllowedCorsOrigin('https://education.softdhara.com', prodPolicy)).toBe(true);
  });

  it('allows valid single-label HTTPS tenant subdomains', () => {
    expect(isAllowedCorsOrigin('https://junayed.softdhara.com', prodPolicy)).toBe(true);
    expect(isAllowedCorsOrigin('https://al-madina-01.softdhara.com', prodPolicy)).toBe(true);
  });

  it('rejects insecure HTTP tenant subdomains in production', () => {
    expect(isAllowedCorsOrigin('http://junayed.softdhara.com', prodPolicy)).toBe(false);
  });

  it('rejects spoofed, multi-level, and untrusted origins', () => {
    expect(isAllowedCorsOrigin('https://evil-softdhara.com', prodPolicy)).toBe(false);
    expect(isAllowedCorsOrigin('https://softdhara.com.evil.com', prodPolicy)).toBe(false);
    expect(isAllowedCorsOrigin('https://a.b.softdhara.com', prodPolicy)).toBe(false);
    expect(isAllowedCorsOrigin('https://softdhara.com:8443', prodPolicy)).toBe(false);
    expect(isAllowedCorsOrigin('https://attacker.example', prodPolicy)).toBe(false);
  });

  it('allows localhost subdomains only in development mode', () => {
    expect(isAllowedCorsOrigin('http://demo.localhost:3000', prodPolicy)).toBe(false);
    expect(isAllowedCorsOrigin('http://demo.localhost:3000', { ...prodPolicy, isDev: true })).toBe(
      true,
    );
  });
});
