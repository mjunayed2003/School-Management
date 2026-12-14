import { describe, expect, it } from 'vitest';
import { sanitizeReturnUrl } from './redirect-validator';

describe('sanitizeReturnUrl', () => {
  it('allows safe internal application paths', () => {
    expect(sanitizeReturnUrl('/dashboard', '/dashboard')).toBe('/dashboard');
    expect(sanitizeReturnUrl('/dashboard/people?tab=students', '/dashboard')).toBe(
      '/dashboard/people?tab=students',
    );
  });

  it('prevents redirect loops back into login and 2FA routes', () => {
    expect(sanitizeReturnUrl('/login', '/dashboard')).toBe('/dashboard');
    expect(sanitizeReturnUrl('/login/2fa', '/dashboard')).toBe('/dashboard');
    expect(sanitizeReturnUrl('/login/2fa?token=abc', '/dashboard')).toBe('/dashboard');
    expect(sanitizeReturnUrl('/2fa/enroll', '/dashboard')).toBe('/dashboard');
    expect(sanitizeReturnUrl('/platform/login', '/platform')).toBe('/platform');
    expect(sanitizeReturnUrl('/reset', '/dashboard')).toBe('/dashboard');
  });

  it('rejects open-redirect and scheme payloads', () => {
    expect(sanitizeReturnUrl('//evil.com', '/dashboard')).toBe('/dashboard');
    expect(sanitizeReturnUrl('https://evil.com', '/dashboard')).toBe('/dashboard');
    expect(sanitizeReturnUrl('/javascript:alert(1)', '/dashboard')).toBe('/dashboard');
    expect(sanitizeReturnUrl('/\\evil.com', '/dashboard')).toBe('/dashboard');
  });
});
