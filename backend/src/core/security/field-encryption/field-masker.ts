import type { FieldType } from './field-encryption.types.js';

/**
 * Masks a phone number for safe display (e.g. 01*******89).
 */
export function maskPhoneNumber(phone: string): string {
  const cleaned = phone.trim();
  if (cleaned.length < 5) {
    return '***';
  }

  if (cleaned.startsWith('+880')) {
    const suffix = cleaned.slice(-2);
    const starCount = Math.max(1, cleaned.length - 4 - 2);
    return `+880${'*'.repeat(starCount)}${suffix}`;
  }

  if (cleaned.startsWith('01') && cleaned.length >= 10) {
    const prefix = cleaned.slice(0, 2);
    const suffix = cleaned.slice(-2);
    const starCount = Math.max(1, cleaned.length - 4);
    return `${prefix}${'*'.repeat(starCount)}${suffix}`;
  }

  // Fallback for general phone formats
  const prefixLen = Math.min(2, Math.floor(cleaned.length / 3));
  const suffixLen = Math.min(2, Math.floor(cleaned.length / 3));
  const starCount = Math.max(1, cleaned.length - prefixLen - suffixLen);
  return `${cleaned.slice(0, prefixLen)}${'*'.repeat(starCount)}${cleaned.slice(-suffixLen)}`;
}

/**
 * Masks a National ID (10-digit smart card or 13/17-digit legacy NID).
 */
export function maskNid(nid: string): string {
  const cleaned = nid.trim();
  if (cleaned.length <= 6) {
    return '***';
  }

  if (cleaned.length === 10) {
    // 10-digit smart NID: show first 3 and last 3
    return `${cleaned.slice(0, 3)}****${cleaned.slice(-3)}`;
  }

  if (cleaned.length === 17) {
    // 17-digit NID: show 4-digit birth year prefix and last 3 digits
    return `${cleaned.slice(0, 4)}${'*'.repeat(10)}${cleaned.slice(-3)}`;
  }

  // General length NID
  const prefixLen = Math.min(3, Math.floor(cleaned.length / 3));
  const suffixLen = Math.min(3, Math.floor(cleaned.length / 3));
  const starCount = Math.max(1, cleaned.length - prefixLen - suffixLen);
  return `${cleaned.slice(0, prefixLen)}${'*'.repeat(starCount)}${cleaned.slice(-suffixLen)}`;
}

/**
 * Masks a Birth Registration Number (standard 17 digits).
 */
export function maskBirthRegNo(brn: string): string {
  const cleaned = brn.trim();
  if (cleaned.length <= 7) {
    return '***';
  }

  if (cleaned.length === 17) {
    // Standard 17-digit BRN: show 4-digit birth year prefix and last 3 digits
    return `${cleaned.slice(0, 4)}${'*'.repeat(10)}${cleaned.slice(-3)}`;
  }

  const prefixLen = Math.min(4, Math.floor(cleaned.length / 3));
  const suffixLen = Math.min(3, Math.floor(cleaned.length / 3));
  const starCount = Math.max(1, cleaned.length - prefixLen - suffixLen);
  return `${cleaned.slice(0, prefixLen)}${'*'.repeat(starCount)}${cleaned.slice(-suffixLen)}`;
}

/**
 * Masks an email address (e.g. j***e@example.com).
 */
export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0 || atIndex === trimmed.length - 1) {
    return '***';
  }

  const user = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex);

  if (user.length === 1) {
    return `*${domain}`;
  }
  if (user.length === 2) {
    return `${user[0]}*${domain}`;
  }

  const firstChar = user[0];
  const lastChar = user[user.length - 1];
  const starCount = Math.min(3, user.length - 2);
  return `${firstChar}${'*'.repeat(starCount)}${lastChar}${domain}`;
}

/**
 * Masks generic sensitive string (shows first 2 and last 2 characters).
 */
export function maskGeneric(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 4) {
    return '***';
  }

  const prefix = trimmed.slice(0, 2);
  const suffix = trimmed.slice(-2);
  const starCount = Math.max(2, trimmed.length - 4);
  return `${prefix}${'*'.repeat(starCount)}${suffix}`;
}

/**
 * Automatically detects or uses explicit field type to format a masked string.
 */
export function maskField(plaintext: string, type?: FieldType): string {
  if (!plaintext || typeof plaintext !== 'string') {
    return '';
  }

  if (type) {
    switch (type) {
      case 'phone':
        return maskPhoneNumber(plaintext);
      case 'nid':
        return maskNid(plaintext);
      case 'birth_reg_no':
        return maskBirthRegNo(plaintext);
      case 'email':
        return maskEmail(plaintext);
      case 'generic':
        return maskGeneric(plaintext);
    }
  }

  // Auto-detection fallback
  const trimmed = plaintext.trim();
  if (trimmed.includes('@')) {
    return maskEmail(trimmed);
  }
  const digitsOnly = trimmed.replace(/\D/g, '');
  if ((digitsOnly.startsWith('01') && digitsOnly.length === 11) || trimmed.startsWith('+880')) {
    return maskPhoneNumber(trimmed);
  }
  if (digitsOnly.length === 17) {
    return maskBirthRegNo(trimmed);
  }
  if (digitsOnly.length === 10 || digitsOnly.length === 13) {
    return maskNid(trimmed);
  }

  return maskGeneric(trimmed);
}
