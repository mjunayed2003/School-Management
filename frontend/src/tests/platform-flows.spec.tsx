import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { PlatformProvider, PLATFORM_INACTIVITY_TIMEOUT_MS } from '../lib/platform/platform-context';
import { ImpersonationBanner } from '../components/platform/impersonation-banner';
import { PlatformLayoutInner } from '../components/platform/platform-layout-inner';
import { PlatformTenantsClient } from '../app/(platform)/platform/tenants/_components/tenants-client';
import PlatformLoginPage from '../app/(platform)/platform/login/page';
import { apiClient } from '../lib/api-client';
import { middleware } from '../middleware';
import { NextRequest } from 'next/server';

// Mock next/navigation
const mockPush = vi.fn();
let mockPathname = '/platform';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => mockPathname,
}));

describe('Platform Route Group Security & Flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    mockPathname = '/platform';
  });

  describe('1. Impersonation Banner Visibility & Countdown', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('banner is always visible when impersonation is active and displays countdown & read-only badge', async () => {
      const activeImpersonation = {
        isImpersonating: true,
        sessionId: 'imp-test-123',
        tenantId: 't-1001',
        tenantName: 'ঢাকা আইডিয়াল মডেল স্কুল',
        reason: 'সাপোর্ট টিকিট #৪৫২১ অনুসন্ধান',
        expiresAt: Date.now() + 15 * 60 * 1000, // 15 mins
        isReadOnly: true,
      };

      render(
        <PlatformProvider initialImpersonation={activeImpersonation}>
          <ImpersonationBanner />
          <div>Platform Content Here</div>
        </PlatformProvider>,
      );

      // Banner must be in the document
      const banner = screen.getByTestId('impersonation-banner');
      expect(banner).toBeDefined();
      expect(screen.getByText('ঢাকা আইডিয়াল মডেল স্কুল')).toBeDefined();
      expect(screen.getByText('কারণ: “সাপোর্ট টিকিট #৪৫২১ অনুসন্ধান”')).toBeDefined();

      // Read-only indicator badge must be clearly displayed
      const readOnlyBadge = screen.getByTestId('impersonation-readonly-badge');
      expect(readOnlyBadge).toBeDefined();
      expect(readOnlyBadge.textContent).toContain('শুধুমাত্র পাঠযোগ্য মোড');

      // Countdown timer must start at 15:00
      const countdown = screen.getByTestId('impersonation-countdown');
      expect(countdown.textContent).toBe('15:00');

      // Advance time by 65 seconds
      act(() => {
        vi.advanceTimersByTime(65 * 1000);
      });

      // Countdown should decrease to 13:55
      expect(countdown.textContent).toBe('13:55');
    });

    it('clicking "End Session" revokes impersonation and hides the banner', async () => {
      const activeImpersonation = {
        isImpersonating: true,
        sessionId: 'imp-test-123',
        tenantId: 't-1001',
        tenantName: 'ঢাকা আইডিয়াল মডেল স্কুল',
        reason: 'জরুরি অডিট',
        expiresAt: Date.now() + 10 * 60 * 1000,
        isReadOnly: true,
      };

      vi.spyOn(apiClient, 'post').mockResolvedValue({});

      render(
        <PlatformProvider initialImpersonation={activeImpersonation}>
          <ImpersonationBanner />
        </PlatformProvider>,
      );

      expect(screen.getByTestId('impersonation-banner')).toBeDefined();

      const endBtn = screen.getByTestId('end-impersonation-btn');
      await act(async () => {
        fireEvent.click(endBtn);
      });

      // Banner should disappear after revocation
      expect(screen.queryByTestId('impersonation-banner')).toBeNull();
    });

    it('impersonation automatically ends when countdown reaches zero', async () => {
      const activeImpersonation = {
        isImpersonating: true,
        sessionId: 'imp-test-expiring',
        tenantId: 't-1001',
        tenantName: 'ঢাকা আইডিয়াল মডেল স্কুল',
        reason: 'স্বল্পমেয়াদী চেক',
        expiresAt: Date.now() + 3000, // 3 seconds
        isReadOnly: true,
      };

      vi.spyOn(apiClient, 'post').mockResolvedValue({});

      render(
        <PlatformProvider initialImpersonation={activeImpersonation}>
          <ImpersonationBanner />
        </PlatformProvider>,
      );

      expect(screen.getByTestId('impersonation-banner')).toBeDefined();

      // Fast forward past expiration
      await act(async () => {
        vi.advanceTimersByTime(4000);
      });

      expect(screen.queryByTestId('impersonation-banner')).toBeNull();
    });
  });

  describe('2. Non-Super-Admin Access Blocking (403 Forbidden)', () => {
    it('shows 403 Forbidden Access Denied state when user is not SUPER_ADMIN', () => {
      const nonSuperAdminUser = {
        id: 'teacher-1',
        name: 'আব্দুর রহমান',
        email: 'teacher@school.edu.bd',
        role: 'TEACHER', // NOT SUPER_ADMIN
        tenantId: 'tenant-school-1',
        permissions: ['attendance.mark'],
      };

      render(
        <PlatformProvider initialUser={nonSuperAdminUser}>
          <PlatformLayoutInner>
            <div data-testid="secret-platform-data">Secret Platform Tenant Data</div>
          </PlatformLayoutInner>
        </PlatformProvider>,
      );

      // Should display 403 Forbidden screen
      expect(screen.getByTestId('platform-forbidden-state')).toBeDefined();
      expect(screen.getByText(/অননুমোদিত এক্সেস \(403 Forbidden\)/)).toBeDefined();

      // Platform content must NOT be leaked
      expect(screen.queryByTestId('secret-platform-data')).toBeNull();
    });

    it('renders platform layout cleanly when user is SUPER_ADMIN', () => {
      const superAdminUser = {
        id: 'super-admin-1',
        name: 'সুপার অ্যাডমিনিস্ট্রেটর',
        email: 'root@smartcampus.gov.bd',
        role: 'SUPER_ADMIN',
        permissions: ['*'],
      };

      render(
        <PlatformProvider initialUser={superAdminUser}>
          <PlatformLayoutInner>
            <div data-testid="secret-platform-data">Secret Platform Tenant Data</div>
          </PlatformLayoutInner>
        </PlatformProvider>,
      );

      // 403 screen should NOT be shown
      expect(screen.queryByTestId('platform-forbidden-state')).toBeNull();

      // Platform content is rendered
      expect(screen.getByTestId('secret-platform-data')).toBeDefined();
      expect(screen.getByText('প্ল্যাটফর্ম ম্যানেজমেন্ট কনসোল')).toBeDefined();
    });
  });

  describe('3. Platform Session Timeout (10-minute shorter inactivity)', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('enforces 10-minute inactivity timeout and auto-logouts on expiration when enabled', async () => {
      vi.spyOn(apiClient, 'post').mockResolvedValue({});

      render(
        <PlatformProvider enableInactivityTimeout={true}>
          <PlatformLayoutInner>
            <div>Dashboard Content</div>
          </PlatformLayoutInner>
        </PlatformProvider>,
      );

      const timerDisplay = screen.getByTestId('platform-inactivity-timer');
      expect(timerDisplay.textContent).toBe('10:00');

      // Advance by 3 minutes
      act(() => {
        vi.advanceTimersByTime(3 * 60 * 1000);
      });

      expect(timerDisplay.textContent).toBe('07:00');

      // Trigger user activity (e.g. mouse movement or keypress)
      act(() => {
        window.dispatchEvent(new Event('mousemove'));
      });

      // Timer resets back to 10:00
      expect(timerDisplay.textContent).toBe('10:00');

      // Now let 10 full minutes pass without activity
      await act(async () => {
        vi.advanceTimersByTime(PLATFORM_INACTIVITY_TIMEOUT_MS + 1000);
      });

      // User is logged out and redirected to platform login
      expect(mockPush).toHaveBeenCalledWith('/platform/login');
    });

    it('does not auto-logout when inactivity timeout is disabled by default', async () => {
      vi.spyOn(apiClient, 'post').mockResolvedValue({});

      render(
        <PlatformProvider>
          <PlatformLayoutInner>
            <div>Dashboard Content</div>
          </PlatformLayoutInner>
        </PlatformProvider>,
      );

      const timerDisplay = screen.getByTestId('platform-inactivity-timer');
      expect(timerDisplay.textContent).toBe('সক্রিয় (সীমাহীন)');

      // Advance by 15 minutes (900,000ms)
      await act(async () => {
        vi.advanceTimersByTime(15 * 60 * 1000);
      });

      // User remains logged in - auto logout not triggered
      expect(mockPush).not.toHaveBeenCalledWith('/platform/login');
    });
  });

  describe('4. Impersonation Mandatory Reason Validation', () => {
    it('requires minimum 5 characters reason before starting impersonation', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        items: [
          {
            id: '11111111-1111-4111-8111-111111111111',
            nameBn: 'ঢাকা আইডিয়াল মডেল স্কুল',
            nameEn: 'Dhaka Ideal Model School',
            institutionType: 'SCHOOL',
            plan: 'PREMIUM',
            subdomain: 'dhaka-ideal',
            status: 'ACTIVE',
            createdAt: '2026-01-10T10:00:00Z',
            _count: { users: 42 },
          },
        ],
        pagination: { total: 1 },
      });
      vi.spyOn(apiClient, 'post').mockResolvedValue({
        impersonationSessionId: 'imp-live-1',
        expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      });

      render(
        <PlatformProvider>
          <ImpersonationBanner />
          <PlatformTenantsClient />
        </PlatformProvider>,
      );

      // Find impersonate button for tenant loaded from API
      const impBtn = await screen.findByTestId('impersonate-btn-dhaka-ideal');
      fireEvent.click(impBtn);

      // Impersonation modal opens
      expect(screen.getByText('ইম্পারসনেশন সেশন আরম্ভ')).toBeDefined();

      const submitBtn = screen.getByTestId('start-impersonate-submit-btn');

      // Try submitting without reason
      await act(async () => {
        fireEvent.click(submitBtn);
      });

      // Error message must be shown
      expect(screen.getByText(/অন্তত ৫ অক্ষরের যুক্তিযুক্ত কারণ প্রদান আবশ্যক/)).toBeDefined();

      // Enter valid reason
      const reasonInput = screen.getByLabelText(/ইম্পারসনেশনের যুক্তিযুক্ত কারণ/);
      fireEvent.change(reasonInput, {
        target: { value: 'টিকিট #৪৫২১ এর প্রেক্ষিতে গ্রেডিং কনফিগারেশন নিরীক্ষা' },
      });

      await act(async () => {
        fireEvent.click(submitBtn);
      });

      // Banner should now appear
      expect(screen.getByTestId('impersonation-banner')).toBeDefined();
    });
  });

  describe('5. Platform Login Security', () => {
    it('displays generic error messages on authentication failure', async () => {
      vi.spyOn(apiClient, 'post').mockRejectedValue({
        status: 401,
        message: 'Unauthorized',
      });

      render(<PlatformLoginPage />);

      const identifierInput = screen.getByLabelText(/সুপার অ্যাডমিন ইমেইল/);
      const passwordInput = screen.getByLabelText(/মাস্টার পাসওয়ার্ড/);
      const totpInput = screen.getByLabelText(/২-ফ্যাক্টর অথেন্টিকেটর কোড/);
      const submitBtn = screen.getByTestId('platform-login-submit');

      fireEvent.change(identifierInput, { target: { value: 'root@smartcampus.gov.bd' } });
      fireEvent.change(passwordInput, { target: { value: 'wrong-password-123' } });
      fireEvent.change(totpInput, { target: { value: '123456' } });

      await act(async () => {
        fireEvent.click(submitBtn);
      });

      const errorMsg = screen.getByTestId('platform-login-error');
      expect(errorMsg.textContent).toContain('প্রদত্ত লগইন তথ্য সঠিক নয়');
      // Never reveal which specific factor failed
      expect(errorMsg.textContent).not.toContain('password');
      expect(errorMsg.textContent).not.toContain('email not found');
    });

    it('displays a server/gateway error instead of invalid credentials on 502 responses', async () => {
      vi.spyOn(apiClient, 'post').mockRejectedValue({
        status: 502,
        message: 'Bad Gateway',
      });

      render(<PlatformLoginPage />);

      fireEvent.change(screen.getByLabelText(/সুপার অ্যাডমিন ইমেইল/), {
        target: { value: 'root@smartcampus.gov.bd' },
      });
      fireEvent.change(screen.getByLabelText(/মাস্টার পাসওয়ার্ড/), {
        target: { value: 'DummyPassword123!@#' },
      });

      await act(async () => {
        fireEvent.click(screen.getByTestId('platform-login-submit'));
      });

      const errorMsg = screen.getByTestId('platform-login-error');
      expect(errorMsg.textContent).toContain('Unable to reach the authentication server');
      expect(errorMsg.textContent).not.toContain('Invalid login credentials');
    });
  });

  describe('6. Super Admin Audit Regression Tests (Middleware Session Expiry & Dynamic Header)', () => {
    it('does not redirect-loop on /platform/login?session_expired=1 when stale platform cookies exist', () => {
      const req = new NextRequest(
        'http://localhost:3000/platform/login?returnUrl=%2Fplatform&session_expired=1',
        {
          headers: {
            host: 'localhost:3000',
            cookie:
              'platform_token=verified_super_admin; sc_plat_access_token=expired.jwt.token; auth_role=SUPER_ADMIN',
          },
        },
      );

      const res = middleware(req);
      // Must NOT redirect back to /platform (status 307/302)
      expect(res.status).toBe(200);
      const setCookieHeader = res.headers.get('set-cookie') || '';
      expect(setCookieHeader).toContain('sc_plat_access_token=;');
      expect(setCookieHeader).toContain('platform_token=;');
    });

    it('renders route-specific title in PlatformLayoutInner header instead of hardcoded Dashboard', () => {
      mockPathname = '/platform/tenants';
      render(
        <PlatformProvider>
          <PlatformLayoutInner countsHydratedFromServer={true}>
            <div>Tenants Body</div>
          </PlatformLayoutInner>
        </PlatformProvider>,
      );

      const heading = screen.getByRole('heading', { level: 1 });
      expect(heading.textContent).toBe('শিক্ষাপ্রতিষ্ঠান (Tenants)');
    });
  });
});
