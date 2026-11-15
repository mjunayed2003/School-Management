import { describe, expect, it } from 'vitest';
import { PasswordService } from '../password.service.js';

describe('PasswordService & Password Policy', () => {
  const passwordService = new PasswordService();

  describe('Argon2id Hashing & Verification', () => {
    it('hashes passwords using Argon2id with documented parameters', async () => {
      const rawPassword = 'ValidStrongPassword123!';
      const hash = await passwordService.hashPassword(rawPassword);

      expect(hash).toContain('$argon2id$');
      expect(hash).toContain('m=65536,t=3,p=4');

      const isValid = await passwordService.verifyPassword(hash, rawPassword);
      expect(isValid).toBe(true);

      const isInvalid = await passwordService.verifyPassword(hash, 'WrongPassword123!');
      expect(isInvalid).toBe(false);
    });

    it('dummyVerifyPassword executes without throwing and returns false for timing equalization', async () => {
      const result = await passwordService.dummyVerifyPassword();
      expect(result).toBe(false);
    });
  });

  describe('Password Policy Enforcement', () => {
    it('rejects passwords shorter than 10 characters', () => {
      const result = passwordService.validatePasswordPolicy('Short1!');
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('at least 10 characters'))).toBe(true);
    });

    it('rejects common passwords from the blocklist', () => {
      const commonPasswords = ['password123', 'admin12345', 'bangladesh1', '1234567890'];
      for (const pass of commonPasswords) {
        const result = passwordService.validatePasswordPolicy(pass);
        expect(result.valid).toBe(false);
        expect(result.errors.some((e) => e.includes('too common'))).toBe(true);
      }
    });

    it('rejects passwords containing the user email or local part', () => {
      const result1 = passwordService.validatePasswordPolicy('MySecretteacher123!', {
        email: 'teacher@school.edu.bd',
      });
      expect(result1.valid).toBe(false);
      expect(result1.errors.some((e) => e.includes('email'))).toBe(true);

      const result2 = passwordService.validatePasswordPolicy('Prefix_admin@school.edu.bd_Suffix', {
        email: 'admin@school.edu.bd',
      });
      expect(result2.valid).toBe(false);
      expect(result2.errors.some((e) => e.includes('email'))).toBe(true);
    });

    it('rejects passwords containing parts of user personal name', () => {
      const result = passwordService.validatePasswordPolicy('SecretAnisur987!', {
        fullName: 'Dr. Anisur Rahman',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('personal name'))).toBe(true);
    });

    it('accepts compliant, strong passwords', () => {
      const result = passwordService.validatePasswordPolicy('Dhaka#Campus$Secure2026', {
        email: 'admin@dhaka-ideal.edu.bd',
        fullName: 'Fatima Akhtar',
      });
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });
});
