import { describe, expect, it } from 'vitest';
import { validateSubdomain } from '../subdomain.validator.js';

describe('Subdomain Validator & Reserved Words Blocking', () => {
  it('accepts valid alphanumeric subdomains with single hyphens', () => {
    const valid = [
      'dhaka-ideal',
      'baitul-hikmah',
      'scholars-school',
      'poly-tech-01',
      'kgh-campus',
      'bangladesh123',
    ];

    for (const sub of valid) {
      const result = validateSubdomain(sub);
      expect(result.isValid).toBe(true);
      expect(result.normalizedSubdomain).toBe(sub);
      expect(result.error).toBeUndefined();
    }
  });

  it('normalizes uppercase and trimmed inputs', () => {
    const result = validateSubdomain('  DHAKA-ideal  ');
    expect(result.isValid).toBe(true);
    expect(result.normalizedSubdomain).toBe('dhaka-ideal');
  });

  it('rejects subdomains shorter than 3 characters', () => {
    expect(validateSubdomain('ab').isValid).toBe(false);
    expect(validateSubdomain('a').isValid).toBe(false);
    expect(validateSubdomain('').isValid).toBe(false);
  });

  it('rejects subdomains longer than 63 characters', () => {
    const longSub = 'a'.repeat(64);
    const result = validateSubdomain(longSub);
    expect(result.isValid).toBe(false);
    expect(result.error).toMatch(/cannot exceed 63 characters/);
  });

  it('rejects subdomains with invalid characters or special symbols', () => {
    const invalid = [
      'dhaka_ideal', // Underscore not allowed
      'dhaka.ideal', // Dots not allowed
      'school@campus', // Special symbol
      'school campus', // Space
      'বাংলা-স্কুল', // Non-ASCII in DNS label
    ];

    for (const sub of invalid) {
      const result = validateSubdomain(sub);
      expect(result.isValid).toBe(false);
      expect(result.error).toMatch(/lowercase alphanumeric characters and single hyphens/);
    }
  });

  it('rejects subdomains starting or ending with a hyphen', () => {
    expect(validateSubdomain('-dhaka-school').isValid).toBe(false);
    expect(validateSubdomain('dhaka-school-').isValid).toBe(false);
    expect(validateSubdomain('-school-').isValid).toBe(false);
  });

  it('rejects subdomains with consecutive hyphens', () => {
    const result = validateSubdomain('dhaka--school');
    expect(result.isValid).toBe(false);
    expect(result.error).toMatch(/consecutive hyphens/);
  });

  it('strictly blocks platform reserved words (case-insensitive)', () => {
    const reservedList = [
      'admin',
      'ADMIN',
      'administrator',
      'api',
      'app',
      'billing',
      'dashboard',
      'education',
      'EDUCATION',
      'help',
      'mail',
      'platform',
      'portal',
      'root',
      'secure',
      'security',
      'smtp',
      'status',
      'superadmin',
      'support',
      'system',
      'test',
      'www',
    ];

    for (const word of reservedList) {
      const result = validateSubdomain(word);
      expect(result.isValid).toBe(false);
      expect(result.error).toMatch(/reserved by the platform/);
    }
  });
});
