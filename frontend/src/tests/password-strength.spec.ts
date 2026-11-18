import { describe, it, expect } from 'vitest';
import { evaluatePasswordStrength } from '../components/auth/password-strength-meter';

describe('Password Policy & Strength Meter', () => {
  it('rejects passwords shorter than 10 characters', () => {
    const res = evaluatePasswordStrength('Pass1@');
    expect(res.isValid).toBe(false);
    const lenRule = res.rules.find((r) => r.id === 'length');
    expect(lenRule?.met).toBe(false);
  });

  it('rejects passwords missing uppercase, lowercase, number, or special characters', () => {
    // Missing symbol
    const noSymbol = evaluatePasswordStrength('Password1234');
    expect(noSymbol.isValid).toBe(false);
    expect(noSymbol.rules.find((r) => r.id === 'special')?.met).toBe(false);

    // Missing number
    const noNumber = evaluatePasswordStrength('Password@Secret');
    expect(noNumber.isValid).toBe(false);
    expect(noNumber.rules.find((r) => r.id === 'number')?.met).toBe(false);

    // Missing uppercase
    const noUpper = evaluatePasswordStrength('password123@#');
    expect(noUpper.isValid).toBe(false);
    expect(noUpper.rules.find((r) => r.id === 'uppercase')?.met).toBe(false);
  });

  it('rejects common passwords from the blocklist even if length is met', () => {
    const common1 = evaluatePasswordStrength('12345678901');
    expect(common1.isCommon).toBe(true);
    expect(common1.isValid).toBe(false);

    const common2 = evaluatePasswordStrength('password1234');
    expect(common2.isCommon).toBe(true);
    expect(common2.isValid).toBe(false);
  });

  it('accepts compliant strong passwords with full score', () => {
    const strong = evaluatePasswordStrength('StrongP@ssw0rd!2026');
    expect(strong.isValid).toBe(true);
    expect(strong.score).toBe(4);
    expect(strong.level).toBe('strong');
    expect(strong.rules.every((r) => r.met)).toBe(true);
  });
});
