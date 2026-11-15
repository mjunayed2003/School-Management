import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';
import { ARGON2_CONFIG, COMMON_PASSWORDS_BLOCKLIST, PASSWORD_POLICY } from './auth.constants.js';

export interface PasswordValidationResult {
  valid: boolean;
  errors: string[];
}

export interface UserPasswordContext {
  email?: string | null | undefined;
  fullName?: string | null | undefined;
}

@Injectable()
export class PasswordService {
  /**
   * Pre-computed valid Argon2id dummy hash used for constant-time verification dummy runs.
   * Equalizes execution time when a requested email does not exist or the account is locked.
   */
  private readonly dummyHashPromise: Promise<string>;

  constructor() {
    this.dummyHashPromise = argon2.hash('__timing_equalization_dummy_password_constant__', {
      type: argon2.argon2id,
      memoryCost: ARGON2_CONFIG.memoryCost,
      timeCost: ARGON2_CONFIG.timeCost,
      parallelism: ARGON2_CONFIG.parallelism,
    });
  }

  /**
   * Hashes a password using Argon2id with documented parameters.
   */
  async hashPassword(password: string): Promise<string> {
    return argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: ARGON2_CONFIG.memoryCost,
      timeCost: ARGON2_CONFIG.timeCost,
      parallelism: ARGON2_CONFIG.parallelism,
    });
  }

  /**
   * Verifies an input password against an Argon2id hash.
   */
  async verifyPassword(hash: string, candidate: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, candidate);
    } catch {
      return false;
    }
  }

  /**
   * Executes a real Argon2id verify operation against a dummy hash to equalize timing
   * when an email does not exist or an account is locked, eliminating timing side-channels.
   */
  async dummyVerifyPassword(): Promise<boolean> {
    const dummyHash = await this.dummyHashPromise;
    try {
      await argon2.verify(dummyHash, '__wrong_dummy_candidate__');
    } catch {
      // Ignored: expected to fail
    }
    return false;
  }

  /**
   * Validates password against the strict platform security policy:
   * 1. Min 10 chars, max 128 chars.
   * 2. Cannot match any known common password.
   * 3. Cannot contain user's email or parts of their full name.
   */
  validatePasswordPolicy(
    password: string,
    context?: UserPasswordContext,
  ): PasswordValidationResult {
    const errors: string[] = [];

    if (!password || password.length < PASSWORD_POLICY.MIN_LENGTH) {
      errors.push(`Password must be at least ${PASSWORD_POLICY.MIN_LENGTH} characters long`);
    }

    if (password && password.length > PASSWORD_POLICY.MAX_LENGTH) {
      errors.push(`Password cannot exceed ${PASSWORD_POLICY.MAX_LENGTH} characters`);
    }

    const lowerPassword = password.toLowerCase();

    // Check against common passwords blocklist
    if (COMMON_PASSWORDS_BLOCKLIST.has(lowerPassword)) {
      errors.push(
        'Password is too common or easily guessable. Please choose a more complex password.',
      );
    }

    if (context) {
      // Check email containment
      if (context.email) {
        const emailLower = context.email.toLowerCase().trim();
        const localPart = emailLower.split('@')[0] ?? '';
        if (lowerPassword.includes(emailLower)) {
          errors.push('Password cannot contain your email address');
        } else if (localPart.length >= 3 && lowerPassword.includes(localPart)) {
          errors.push('Password cannot contain the username portion of your email address');
        }
      }

      // Check full name containment
      if (context.fullName) {
        const nameTokens = context.fullName
          .toLowerCase()
          .split(/\s+/)
          .map((t) => t.replace(/[^a-z0-9]/g, ''))
          .filter((t) => t.length >= 3);

        for (const token of nameTokens) {
          if (lowerPassword.includes(token)) {
            errors.push('Password cannot contain parts of your personal name');
            break;
          }
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}
