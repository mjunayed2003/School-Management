import { z } from 'zod';

/**
 * Regular expression matching zero-width and invisible control characters:
 * - \u200B: Zero-width space
 * - \u200C: Zero-width non-joiner (ZWNJ) - disallowed in identifiers/codes
 * - \u200D: Zero-width joiner (ZWJ) - disallowed in identifiers/codes
 * - \uFEFF: Zero-width no-break space / Byte Order Mark (BOM)
 * - \u00AD: Soft hyphen
 * - \u200E, \u200F: Left-to-right / Right-to-left marks
 * - \u202A-\u202E: Directional embeddings, overrides, and pop directional formatting
 * - \u2066-\u2069: Directional isolates
 */
export const INVISIBLE_CHARS_REGEX = /[\u200B\uFEFF\u00AD\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

/**
 * Strips zero-width characters, bidi overrides, control characters,
 * normalizes to Unicode NFKC, and trims whitespace.
 */
export function sanitizeUnicodeText(val: string): string {
  if (typeof val !== 'string') return '';
  return val
    .normalize('NFKC')
    .replace(INVISIBLE_CHARS_REGEX, '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim();
}

/**
 * Validates and sanitizes structured codes (e.g. subject codes, fee plan codes, level codes).
 * Converts to uppercase, strips all zero-width characters and whitespace,
 * and restricts to alphanumeric, hyphen, and underscore: [A-Z0-9_-]+
 */
export function sanitizeIdentifierCode(val: string): string {
  if (typeof val !== 'string') return '';
  const cleaned = val
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\uFEFF\u00AD\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/[\x00-\x1F\x7F]/g, '')
    .trim()
    .toUpperCase();
  return cleaned;
}

/**
 * Zod transformer for general text fields (names, descriptions).
 * Ensures that the string after stripping invisible characters is non-empty.
 */
export const safeUnicodeString = (min = 1, max = 100) =>
  z
    .string()
    .transform((val) => sanitizeUnicodeText(val))
    .refine((val) => val.length >= min, {
      message: `Must contain at least ${min} visible printable character(s)`,
    })
    .refine((val) => val.length <= max, {
      message: `Must not exceed ${max} characters`,
    });

/**
 * Zod schema for identifier codes (codes for subjects, levels, fee plans, grade scales).
 */
export const safeCodeString = (min = 1, max = 50) =>
  z
    .string()
    .transform((val) => sanitizeIdentifierCode(val))
    .refine((val) => val.length >= min, {
      message: `Code must contain at least ${min} character(s)`,
    })
    .refine((val) => val.length <= max, {
      message: `Code must not exceed ${max} characters`,
    })
    .refine((val) => /^[A-Z0-9_-]+$/.test(val), {
      message: 'Code must only contain uppercase alphanumeric characters, hyphens, and underscores',
    });

/**
 * Zod schema for standard UUID strings (case-insensitive hexadecimal with hyphens).
 * Accepts any valid 8-4-4-4-12 hex format without strict RFC version limits.
 */
export const safeUuidSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/, {
    message: 'Invalid UUID format',
  });

