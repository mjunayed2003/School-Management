import crypto from 'node:crypto';
import type { FieldType } from './field-encryption.types.js';

const BANGLA_TO_WESTERN: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

/**
 * Normalizes Bangla numeral characters (০-৯) to standard Western digits (0-9).
 */
export function convertBanglaDigits(input: string): string {
  return input.replace(/[০-৯]/g, (char) => BANGLA_TO_WESTERN[char] ?? char);
}

/**
 * Normalizes phone numbers to standard 11-digit Bangladeshi format (01XXXXXXXXX).
 * Handles international prefix (+880, 880, 00880), spaces, dashes, and Bangla numerals.
 */
export function normalizePhoneNumber(phone: string): string {
  if (!phone || typeof phone !== 'string') return '';

  // 1. Convert Bangla digits
  let normalized = convertBanglaDigits(phone.trim());

  // 2. Remove all non-digits
  let digits = normalized.replace(/\D/g, '');

  // 3. Normalize international prefixes to national 01... format
  if (digits.startsWith('00880')) {
    digits = '0' + digits.slice(5);
  } else if (digits.startsWith('880')) {
    digits = '0' + digits.slice(3);
  }

  // 4. Handle 10-digit number without leading 0 (e.g. 1712345678)
  if (digits.length === 10 && digits.startsWith('1')) {
    digits = '0' + digits;
  }

  return digits;
}

/**
 * Normalizes National ID (NID) by converting Bangla numerals and stripping spaces, hyphens, and dots.
 */
export function normalizeNid(nid: string): string {
  if (!nid || typeof nid !== 'string') return '';
  const converted = convertBanglaDigits(nid.trim());
  return converted.replace(/[\s\-_.]/g, '').toUpperCase();
}

/**
 * Normalizes Birth Registration Number (17-digit BRN) by converting Bangla numerals and stripping non-digits.
 */
export function normalizeBirthRegNo(brn: string): string {
  if (!brn || typeof brn !== 'string') return '';
  const converted = convertBanglaDigits(brn.trim());
  return converted.replace(/\D/g, '');
}

/**
 * Normalizes field input for deterministic blind indexing based on field type.
 */
export function normalizeFieldForIndex(value: string, type: FieldType = 'generic'): string {
  if (!value || typeof value !== 'string') return '';

  switch (type) {
    case 'phone':
      return normalizePhoneNumber(value);
    case 'nid':
      return normalizeNid(value);
    case 'birth_reg_no':
      return normalizeBirthRegNo(value);
    case 'email':
      return value.trim().toLowerCase().normalize('NFKC');
    case 'generic':
    default:
      return value.trim().normalize('NFKC');
  }
}

/**
 * Computes a deterministic HMAC-SHA256 blind index with domain separation.
 * Returns a 64-character hexadecimal string.
 *
 * @param plaintext The raw or normalized sensitive string
 * @param blindIndexKey The HMAC secret key (Buffer or string)
 * @param type The field type for domain separation and normalization
 */
export function computeBlindIndex(
  plaintext: string,
  blindIndexKey: Buffer | string,
  type: FieldType = 'generic',
): string {
  const normalized = normalizeFieldForIndex(plaintext, type);
  if (!normalized) {
    return '';
  }

  // Domain separation prefix prevents cross-field index correlation
  const domainMessage = `${type}:${normalized}`;

  return crypto.createHmac('sha256', blindIndexKey).update(domainMessage).digest('hex');
}
