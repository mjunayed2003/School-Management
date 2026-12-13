import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import SecuritySettingsPage from '../app/(dashboard)/dashboard/settings/security/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient, clearApiCache } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/settings/security',
  useSearchParams: () => new URLSearchParams(),
}));

const USER: CurrentUser = {
  id: 'usr-1',
  name: 'Principal Admin',
  role: 'ADMIN',
  permissions: ['security.manage'],
};

function renderPage(user: CurrentUser | null) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <SecuritySettingsPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Account Security Settings Page (/dashboard/settings/security)', () => {
  afterEach(() => {
    cleanup();
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('shows Authentication Required when unauthenticated and does not fetch sessions', () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({});
    renderPage(null);
    expect(screen.getByText(/Authentication Required/i)).toBeTruthy();
    const sessionCalls = getSpy.mock.calls.filter(([p]) => String(p).includes('/sessions'));
    expect(sessionCalls).toHaveLength(0);
  });

  it('updates password via /api/v1/auth/change-password, completes 2FA enrollment, and revokes sessions', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
      if (path === '/api/v1/auth/me') {
        return { user: { id: 'usr-1', twoFactorEnabled: false } };
      }
      if (path === '/api/v1/auth/sessions') {
        return {
          sessions: [
            {
              id: 'sess-current',
              deviceInfo: 'Chrome on Linux',
              ipAddress: '103.145.10.1',
              createdAt: '2026-12-05T10:00:00Z',
              lastUsedAt: '2026-12-05T12:00:00Z',
              isCurrent: true,
            },
            {
              id: 'sess-other',
              deviceInfo: 'Firefox on Android',
              ipAddress: '103.145.10.2',
              createdAt: '2026-12-04T10:00:00Z',
              lastUsedAt: '2026-12-04T15:00:00Z',
              isCurrent: false,
            },
          ],
        };
      }
      return {};
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async (path: string) => {
      if (path === '/api/v1/auth/change-password') return { success: true };
      if (path === '/api/v1/auth/2fa/enroll') {
        return {
          success: true,
          secret: 'JBSWY3DPEHPK3PXP',
          otpauthUri: 'otpauth://totp/SmartCampus:admin',
          qrCodeDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
          recoveryCodes: ['ABCD-1234', 'EFGH-5678'],
        };
      }
      if (path === '/api/v1/auth/2fa/confirm') return { success: true };
      return {};
    });

    const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({ success: true });

    renderPage(USER);

    // 1. Change password hits /api/v1/auth/change-password
    await waitFor(() => expect(screen.getByText('Firefox on Android')).toBeTruthy());
    fireEvent.change(screen.getByLabelText(/^Current Password$/i), {
      target: { value: 'OldPass123!@#' },
    });
    fireEvent.change(screen.getByLabelText(/^New Password$/i), {
      target: { value: 'NewStrongPass99!@#' },
    });
    fireEvent.change(screen.getByLabelText(/^Confirm New Password$/i), {
      target: { value: 'NewStrongPass99!@#' },
    });
    fireEvent.click(screen.getByTestId('update-password-btn'));

    await waitFor(() =>
      expect(postSpy).toHaveBeenCalledWith('/api/v1/auth/change-password', {
        currentPassword: 'OldPass123!@#',
        newPassword: 'NewStrongPass99!@#',
      }),
    );

    // 2. 2FA enrollment + confirm wipes secret from DOM
    fireEvent.click(screen.getByTestId('start-2fa-enroll-btn'));
    await waitFor(() =>
      expect(screen.getByTestId('twofa-secret-value').textContent).toBe('JBSWY3DPEHPK3PXP'),
    );
    fireEvent.change(screen.getByLabelText(/6-Digit Authenticator Code/i), {
      target: { value: '654321' },
    });
    fireEvent.click(screen.getByTestId('confirm-2fa-btn'));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/auth/2fa/confirm', { code: '654321' });
      expect(screen.queryByTestId('twofa-secret-value')).toBeNull();
      expect(screen.getByTestId('twofa-status-badge').textContent).toBe('Enabled');
    });

    // 3. Revoke another active session
    fireEvent.click(screen.getByTestId('revoke-session-sess-other'));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('/api/v1/auth/sessions/sess-other');
      expect(screen.queryByText('Firefox on Android')).toBeNull();
    });
  });
});
