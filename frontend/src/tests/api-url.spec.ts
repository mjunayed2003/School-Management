import { afterEach, describe, expect, it } from 'vitest';
import {
  getApiConnectOrigins,
  getPublicApiBaseUrl,
  getServerApiBaseUrl,
  normalizeApiV1BaseUrl,
} from '../lib/api-url';
import { buildCspHeader } from '../middleware';

describe('API URL Normalization & CSP connect-src', () => {
  const originalInternal = process.env.INTERNAL_API_URL;
  const originalPublic = process.env.NEXT_PUBLIC_API_URL;

  afterEach(() => {
    if (originalInternal === undefined) {
      delete process.env.INTERNAL_API_URL;
    } else {
      process.env.INTERNAL_API_URL = originalInternal;
    }
    if (originalPublic === undefined) {
      delete process.env.NEXT_PUBLIC_API_URL;
    } else {
      process.env.NEXT_PUBLIC_API_URL = originalPublic;
    }
  });

  describe('normalizeApiV1BaseUrl', () => {
    it('appends /api/v1 when missing from host-only backend URL', () => {
      expect(normalizeApiV1BaseUrl('https://school-management-backend-latest.onrender.com')).toBe(
        'https://school-management-backend-latest.onrender.com/api/v1',
      );
      expect(
        normalizeApiV1BaseUrl('https://school-management-backend-latest.onrender.com///'),
      ).toBe('https://school-management-backend-latest.onrender.com/api/v1');
    });

    it('preserves /api/v1 without duplicating it when already present', () => {
      expect(
        normalizeApiV1BaseUrl('https://school-management-backend-latest.onrender.com/api/v1'),
      ).toBe('https://school-management-backend-latest.onrender.com/api/v1');
      expect(
        normalizeApiV1BaseUrl('https://school-management-backend-latest.onrender.com/api/v1/'),
      ).toBe('https://school-management-backend-latest.onrender.com/api/v1');
    });

    it('falls back to localhost /api/v1 when blank or unset', () => {
      expect(normalizeApiV1BaseUrl('')).toBe('http://localhost:4000/api/v1');
      expect(normalizeApiV1BaseUrl('   ')).toBe('http://localhost:4000/api/v1');
      expect(normalizeApiV1BaseUrl(undefined)).toBe('http://localhost:4000/api/v1');
    });
  });

  describe('getServerApiBaseUrl & getPublicApiBaseUrl', () => {
    it('prefers INTERNAL_API_URL on the server and guarantees /api/v1 suffix', () => {
      process.env.INTERNAL_API_URL = 'https://internal-api.example.com';
      process.env.NEXT_PUBLIC_API_URL = 'https://public-api.example.com/api/v1';

      expect(getServerApiBaseUrl()).toBe('https://internal-api.example.com/api/v1');
      expect(getPublicApiBaseUrl()).toBe('https://public-api.example.com/api/v1');
    });

    it('falls back to NEXT_PUBLIC_API_URL on the server when INTERNAL_API_URL is unset', () => {
      delete process.env.INTERNAL_API_URL;
      process.env.NEXT_PUBLIC_API_URL = 'https://school-management-backend-latest.onrender.com';

      expect(getServerApiBaseUrl()).toBe(
        'https://school-management-backend-latest.onrender.com/api/v1',
      );
    });
  });

  describe('getApiConnectOrigins & CSP connect-src', () => {
    it('extracts exact https and wss origins without path suffixes', () => {
      expect(
        getApiConnectOrigins('https://school-management-backend-latest.onrender.com/api/v1'),
      ).toEqual([
        'https://school-management-backend-latest.onrender.com',
        'wss://school-management-backend-latest.onrender.com',
      ]);
    });

    it('rejects wildcard, invalid, and non-HTTP(S) schemes (negative security test)', () => {
      expect(getApiConnectOrigins('https://*')).toEqual([]);
      expect(getApiConnectOrigins('https://*.softdhara.com')).toEqual([]);
      expect(getApiConnectOrigins('javascript:alert(1)')).toEqual([]);
      expect(getApiConnectOrigins('data:text/html,evil')).toEqual([]);
      expect(getApiConnectOrigins('not-a-valid-url')).toEqual([]);
    });

    it('emits exact origin + wss in production CSP connect-src even when NEXT_PUBLIC_API_URL includes /api/v1', () => {
      process.env.NEXT_PUBLIC_API_URL =
        'https://school-management-backend-latest.onrender.com/api/v1';

      const csp = buildCspHeader({ nonce: 'test-nonce', isDev: false });
      expect(csp).toContain(
        "connect-src 'self' https://school-management-backend-latest.onrender.com wss://school-management-backend-latest.onrender.com",
      );
      expect(csp).not.toContain('https://*');
      expect(csp).not.toContain('/api/v1');
    });
  });
});
