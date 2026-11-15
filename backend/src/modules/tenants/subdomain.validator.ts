import { RESERVED_SUBDOMAINS, SUBDOMAIN_CHARS_REGEX } from '@smart-campus/shared';

export interface SubdomainValidationResult {
  isValid: boolean;
  normalizedSubdomain: string;
  error?: string;
}

/**
 * Validates and normalizes tenant subdomains.
 *
 * Requirements:
 * - Length: 3 to 63 characters (RFC 1035).
 * - Characters: lowercase alphanumeric and hyphens only.
 * - Cannot start or end with a hyphen.
 * - Cannot contain consecutive hyphens (--).
 * - Cannot match reserved platform words (admin, api, billing, app, www, etc.).
 */
export function validateSubdomain(subdomain: string): SubdomainValidationResult {
  if (!subdomain || typeof subdomain !== 'string') {
    return {
      isValid: false,
      normalizedSubdomain: '',
      error: 'Subdomain must be a non-empty string',
    };
  }

  const normalized = subdomain.trim().toLowerCase();

  if (normalized.length < 3) {
    return {
      isValid: false,
      normalizedSubdomain: normalized,
      error: 'Subdomain must be at least 3 characters long',
    };
  }

  if (normalized.length > 63) {
    return {
      isValid: false,
      normalizedSubdomain: normalized,
      error: 'Subdomain cannot exceed 63 characters',
    };
  }

  if (
    !SUBDOMAIN_CHARS_REGEX.test(normalized) ||
    normalized.startsWith('-') ||
    normalized.endsWith('-')
  ) {
    return {
      isValid: false,
      normalizedSubdomain: normalized,
      error:
        'Subdomain must contain only lowercase alphanumeric characters and single hyphens, and cannot start or end with a hyphen',
    };
  }

  if (normalized.includes('--')) {
    return {
      isValid: false,
      normalizedSubdomain: normalized,
      error: 'Subdomain cannot contain consecutive hyphens',
    };
  }

  if ((RESERVED_SUBDOMAINS as readonly string[]).includes(normalized)) {
    return {
      isValid: false,
      normalizedSubdomain: normalized,
      error: `Subdomain '${normalized}' is reserved by the platform and cannot be registered`,
    };
  }

  return {
    isValid: true,
    normalizedSubdomain: normalized,
  };
}
