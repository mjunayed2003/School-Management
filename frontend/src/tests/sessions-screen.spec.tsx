import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import ActiveSessionsPage from '../app/(dashboard)/dashboard/settings/sessions/page';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import { ToastProvider } from '../components/ui/toast';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient, clearApiCache } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/settings/sessions',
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
              <ToastProvider>
                <ActiveSessionsPage />
              </ToastProvider>
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('Active Sessions Settings Page (/dashboard/settings/sessions)', () => {
  afterEach(() => {
    cleanup();
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('shows Authentication Required when signed out and skips /api/v1/auth/sessions', () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({});
    renderPage(null);
    expect(screen.getByText(/Authentication Required/i)).toBeTruthy();
    const sessionCalls = getSpy.mock.calls.filter(([p]) => String(p).includes('/sessions'));
    expect(sessionCalls).toHaveLength(0);
  });

  it('loads sessions from /api/v1/auth/sessions and revokes another session via DELETE', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      sessions: [
        {
          id: 'sess-1',
          deviceInfo: 'Chrome on Linux',
          ipAddress: '103.145.10.1',
          lastUsedAt: '2026-12-05T12:00:00Z',
          isCurrent: true,
        },
        {
          id: 'sess-2',
          deviceInfo: 'Safari on iPhone',
          ipAddress: '103.145.10.2',
          lastUsedAt: '2026-12-04T15:00:00Z',
          isCurrent: false,
        },
      ],
    });
    const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({ success: true });

    renderPage(USER);

    await waitFor(() => expect(screen.getByText('Safari on iPhone')).toBeTruthy());
    expect(getSpy).toHaveBeenCalledWith('/api/v1/auth/sessions');

    fireEvent.click(screen.getByTestId('revoke-session-sess-2'));
    fireEvent.click(screen.getByRole('button', { name: /Yes, Revoke/i }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('/api/v1/auth/sessions/sess-2');
      expect(screen.queryByText('Safari on iPhone')).toBeNull();
    });
  });
});
