import { BadRequestException } from '@nestjs/common';

/**
 * Validates, normalizes, and filters Bangladeshi mobile phone numbers.
 * Provides protection against SMS pumping, premium rate shortcode exploitation,
 * and unauthorized international destination dispatch.
 */

// Bangladeshi valid mobile operators: 013, 014, 015, 016, 017, 018, 019
const BD_MOBILE_REGEX = /^(?:\+880|880|0)?(1[3-9]\d{8})$/;

// Premium rate shortcodes and service numbers that must never receive outbound SMS
const BLOCKED_SHORTCODE_REGEX = /^(?:16\d{3}|999|333|100|101|102|103|104|105|106|109)$/;

export interface PhoneValidationResult {
  raw: string;
  isValid: boolean;
  isBangladeshi: boolean;
  normalized: string;
  operatorCode?: string;
  error?: string;
}

/**
 * Normalizes a phone number to standard E.164 (+8801XXXXXXXXX) and performs strict validation.
 */
export function validateAndNormalizePhone(
  rawPhone: string,
  options: { allowInternational?: boolean } = {},
): PhoneValidationResult {
  if (!rawPhone || typeof rawPhone !== 'string') {
    return {
      raw: rawPhone ?? '',
      isValid: false,
      isBangladeshi: false,
      normalized: '',
      error: 'Phone number is required and must be a string',
    };
  }

  // Remove common whitespace, hyphens, and delimiters
  const cleaned = rawPhone.replace(/[\s\-().]/g, '').trim();

  // 1. Check for blocked shortcode / emergency number
  if (BLOCKED_SHORTCODE_REGEX.test(cleaned)) {
    return {
      raw: rawPhone,
      isValid: false,
      isBangladeshi: true,
      normalized: cleaned,
      error: `Security violation: Phone number '${cleaned}' is a blocked shortcode or emergency service number`,
    };
  }

  // 2. Validate Bangladeshi mobile phone format
  const bdMatch = BD_MOBILE_REGEX.exec(cleaned);
  if (bdMatch && bdMatch[1]) {
    const subscriberNumber = bdMatch[1]; // 1XXXXXXXX
    const operatorPrefix = subscriberNumber.substring(0, 2); // 13, 14, 15, 16, 17, 18, 19
    const normalized = `+880${subscriberNumber}`;

    return {
      raw: rawPhone,
      isValid: true,
      isBangladeshi: true,
      normalized,
      operatorCode: `0${operatorPrefix}`,
    };
  }

  // 3. Handle international number if allowed
  if (cleaned.startsWith('+') || cleaned.startsWith('00')) {
    if (!options.allowInternational) {
      return {
        raw: rawPhone,
        isValid: false,
        isBangladeshi: false,
        normalized: cleaned,
        error:
          'International SMS dispatch is not enabled for this tenant. Only Bangladeshi mobile numbers are accepted.',
      };
    }

    const intlNormalized = cleaned.startsWith('00') ? `+${cleaned.substring(2)}` : cleaned;
    // Basic E.164 check: + followed by 7 to 15 digits
    if (/^\+[1-9]\d{6,14}$/.test(intlNormalized)) {
      return {
        raw: rawPhone,
        isValid: true,
        isBangladeshi: false,
        normalized: intlNormalized,
      };
    }
  }

  return {
    raw: rawPhone,
    isValid: false,
    isBangladeshi: false,
    normalized: cleaned,
    error: `Invalid Bangladeshi mobile phone number: '${rawPhone}'. Must be an 11-digit mobile number starting with 013-019.`,
  };
}

/**
 * Asserts that a phone number is valid, or throws BadRequestException.
 */
export function assertValidPhoneNumber(
  rawPhone: string,
  options: { allowInternational?: boolean } = {},
): string {
  const result = validateAndNormalizePhone(rawPhone, options);
  if (!result.isValid) {
    throw new BadRequestException(result.error);
  }
  return result.normalized;
}
