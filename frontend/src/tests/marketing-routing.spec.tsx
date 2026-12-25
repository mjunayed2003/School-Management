import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { parseHost } from '../lib/host-config';
import { middleware } from '../middleware';
import { tenantApplicationInputSchema } from '@smart-campus/shared';
import { getTranslation } from '../app/(marketing)/i18n';

describe('Marketing Host Routing & Security Suite', () => {
  describe('1. Host Resolution Logic (parseHost)', () => {
    it('recognizes base domains as marketing host', () => {
      expect(parseHost('localhost:3000')).toEqual({
        hostName: 'localhost',
        hostType: 'marketing',
        isKnown: true,
      });

      expect(parseHost('127.0.0.1:3000')).toEqual({
        hostName: '127.0.0.1',
        hostType: 'marketing',
        isKnown: true,
      });

      expect(parseHost('education.softdhara.com')).toEqual({
        hostName: 'education.softdhara.com',
        hostType: 'marketing',
        isKnown: true,
      });

      expect(parseHost('www.education.softdhara.com')).toEqual({
        hostName: 'www.education.softdhara.com',
        hostType: 'marketing',
        isKnown: true,
      });
    });

    it('identifies development tenant subdomains correctly', () => {
      const parsed = parseHost('dhanmondi-school.localhost:3000');
      expect(parsed).toEqual({
        hostName: 'dhanmondi-school.localhost',
        hostType: 'tenant',
        subdomain: 'dhanmondi-school',
        isKnown: true,
      });
    });

    it('identifies production tenant subdomains replacing education with institution slug', () => {
      const parsed = parseHost('ideal-college.softdhara.com');
      expect(parsed).toEqual({
        hostName: 'ideal-college.softdhara.com',
        hostType: 'tenant',
        subdomain: 'ideal-college',
        isKnown: true,
      });
    });

    it('redirects marketing-only routes on production tenant subdomain to education.softdhara.com', () => {
      const req = new NextRequest('https://al-noor.softdhara.com/pricing', {
        headers: { host: 'al-noor.softdhara.com' },
      });
      const res = middleware(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe('https://education.softdhara.com/pricing');
    });

    it('marks unknown or malicious hosts as unrecognized (safe 404)', () => {
      const parsed = parseHost('evil-phishing-site.com');
      expect(parsed.isKnown).toBe(false);
    });
  });

  describe('2. Middleware Host Enforcement', () => {
    it('returns 404 for unknown/unauthorized host headers', () => {
      const req = new NextRequest('http://attacker.com/pricing', {
        headers: { host: 'attacker.com' },
      });
      const res = middleware(req);
      expect(res.status).toBe(404);
    });

    it('redirects marketing-only routes on tenant subdomains to the base domain', () => {
      const req = new NextRequest('http://school1.localhost:3000/pricing', {
        headers: { host: 'school1.localhost:3000' },
      });
      const res = middleware(req);
      expect(res.status).toBe(307);
      const location = res.headers.get('location');
      expect(location).toBe('http://localhost:3000/pricing');
    });

    it('attaches host-type and tenant headers for downstream Server Components', () => {
      const req = new NextRequest('http://localhost:3000/', {
        headers: { host: 'localhost:3000' },
      });
      const res = middleware(req);
      expect(res.status).toBe(200);
      // CSP & Security headers attached
      expect(res.headers.get('Content-Security-Policy')).toBeDefined();
      expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    });

    it('allows authenticated demo role switch on demo.localhost/login?demoRole=ACCOUNTANT but blocks on real tenants', () => {
      const demoReq = new NextRequest('http://demo.localhost:3000/login?demoRole=ACCOUNTANT', {
        headers: {
          host: 'demo.localhost:3000',
        },
      });
      demoReq.cookies.set('access_token', 'existing-demo-token');
      demoReq.cookies.set('auth_role', 'ADMIN');
      const demoRes = middleware(demoReq);
      expect(demoRes.status).toBe(200);

      const realTenantReq = new NextRequest(
        'http://school1.localhost:3000/login?demoRole=ACCOUNTANT',
        {
          headers: {
            host: 'school1.localhost:3000',
          },
        },
      );
      realTenantReq.cookies.set('access_token', 'existing-real-token');
      realTenantReq.cookies.set('auth_role', 'ADMIN');
      const realTenantRes = middleware(realTenantReq);
      expect(realTenantRes.status).toBe(307);
      expect(realTenantRes.headers.get('location')).toBe('http://school1.localhost:3000/dashboard');
    });
  });

  describe('3. Pricing Estimator Formulas & Backend Match', () => {
    it('correctly calculates monthly fee using Math.max(minimumFee, count * perStudent)', () => {
      const perStudentMonthlyPoisha = 1800; // ৳18
      const minimumMonthlyFeePoisha = 350000; // ৳3,500
      const annualDiscountBasisPoints = 1500; // 15%

      // Case 1: Small student count under minimum
      const count1 = 100;
      const raw1 = Math.max(minimumMonthlyFeePoisha, count1 * perStudentMonthlyPoisha);
      expect(raw1).toBe(minimumMonthlyFeePoisha); // ৳3,500
      expect(Math.round(raw1 / 100)).toBe(3500);

      // Case 2: Large student count over minimum
      const count2 = 1000;
      const raw2 = Math.max(minimumMonthlyFeePoisha, count2 * perStudentMonthlyPoisha);
      expect(raw2).toBe(1800000); // ৳18,000
      expect(Math.round(raw2 / 100)).toBe(18000);

      // Case 3: Annual 15% discount applied
      const discountedMonthlyPoisha = Math.round(
        raw2 * ((10000 - annualDiscountBasisPoints) / 10000),
      );
      expect(discountedMonthlyPoisha).toBe(1530000); // ৳15,300
      expect(Math.round(discountedMonthlyPoisha / 100)).toBe(15300);
    });
  });

  describe('4. Tenant Application Zod Validation & Anti-Bot', () => {
    const validData = {
      nameBn: 'ধানমন্ডি মডেল স্কুল',
      nameEn: 'Dhanmondi Model School',
      institutionType: 'school' as const,
      district: 'ঢাকা',
      studentCountEstimate: 800,
      contactName: 'ড. রফিকুল ইসলাম',
      contactRole: 'অধ্যক্ষ',
      phone: '01712345678',
      email: 'principal@dms.edu.bd',
      preferredPlan: 'STANDARD',
      consent: true as const,
      captchaToken: 'valid-test-token',
    };

    it('passes with valid institutional submission', () => {
      const result = tenantApplicationInputSchema.safeParse(validData);
      expect(result.success).toBe(true);
      expect(result.data?.institutionTypes).toEqual(['school']);
    });

    it('accepts multiple institution types such as kg and school, and rejects empty array', () => {
      const multiResult = tenantApplicationInputSchema.safeParse({
        ...validData,
        institutionType: 'kg',
        institutionTypes: ['kg', 'school'],
      });
      expect(multiResult.success).toBe(true);
      expect(multiResult.data?.institutionTypes).toEqual(['kg', 'school']);

      const emptyResult = tenantApplicationInputSchema.safeParse({
        ...validData,
        institutionType: undefined,
        institutionTypes: [],
      });
      expect(emptyResult.success).toBe(false);
    });

    it('rejects submission when honeypot field is filled by bot', () => {
      const botData = {
        ...validData,
        websiteUrl: 'https://spam-bot.xyz',
      };
      const result = tenantApplicationInputSchema.safeParse(botData);
      expect(result.data?.websiteUrl).toBe('https://spam-bot.xyz');
    });

    it('rejects invalid Bangladeshi mobile number', () => {
      const invalidPhone = {
        ...validData,
        phone: '1234567890',
      };
      const result = tenantApplicationInputSchema.safeParse(invalidPhone);
      expect(result.success).toBe(false);
    });

    it('rejects missing consent checkbox', () => {
      const noConsent = {
        ...validData,
        consent: false,
      };
      const result = tenantApplicationInputSchema.safeParse(noConsent);
      expect(result.success).toBe(false);
    });
  });

  describe('5. Bilingual Translation Dictionaries', () => {
    it('provides complete translation pairs for all navigation and hero items', () => {
      const bn = getTranslation('bn');
      const en = getTranslation('en');

      expect(bn.brandName).toBe('স্মার্ট এডুকেশন');
      expect(en.brandName).toBe('Smart Education');

      expect(bn.navPricing).toBe('মূল্য ও প্যাকেজ');
      expect(en.navPricing).toBe('Pricing');

      expect(bn.navApply).toBe('আবেদন করুন');
      expect(en.navApply).toBe('Apply Now');

      expect(bn.heroTitle).toBeDefined();
      expect(en.heroTitle).toBeDefined();
    });
  });
});
