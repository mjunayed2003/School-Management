import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import ApiKeysSettingsPage from '../app/(dashboard)/dashboard/settings/api-keys/page';
import { parseIpAllowlist } from '../app/(dashboard)/dashboard/settings/api-keys/_components/types';
import { I18nProvider } from '../lib/i18n/i18n-context';
import { DashboardLanguageProvider } from '../lib/i18n/dashboard-i18n';
import { AuthProvider } from '../lib/auth/auth-context';
import { BrandingProvider } from '../lib/branding/branding-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import type { CurrentUser } from '../lib/auth/types';
import { apiClient, clearApiCache } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/dashboard/settings/api-keys',
  useSearchParams: () => new URLSearchParams(),
}));

const ADMIN: CurrentUser = {
  id: 'usr-admin-1',
  name: 'Admin',
  role: 'ADMIN',
  permissions: ['apikey.manage'],
};
const TEACHER: CurrentUser = {
  id: 'usr-teacher-1',
  name: 'Teacher',
  role: 'TEACHER',
  permissions: ['student.read'],
};

const KEY = {
  id: 'key-1',
  name: 'Gate 1 Reader',
  keyPrefix: 'sc_live_a1b2c3d4',
  scopes: ['students:read'],
  isSandbox: false,
  rateLimitRpm: 60,
  createdAt: '2026-12-01T00:00:00Z',
};

function renderPage(user: CurrentUser) {
  return render(
    <I18nProvider initialLocale="en">
      <DashboardLanguageProvider defaultLocale="en">
        <BrandingProvider>
          <AuthProvider initialUser={user}>
            <PlatformProvider>
              <ApiKeysSettingsPage />
            </PlatformProvider>
          </AuthProvider>
        </BrandingProvider>
      </DashboardLanguageProvider>
    </I18nProvider>,
  );
}

describe('API Keys Settings Page (/dashboard/settings/api-keys)', () => {
  afterEach(() => {
    cleanup();
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('blocks users without apikey.manage and fires zero API requests', () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue([]);
    renderPage(TEACHER);
    expect(screen.getByText(/Access Denied/i)).toBeTruthy();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('parses comma-separated IP allowlist, trimming and dropping empties', () => {
    expect(parseIpAllowlist(' 10.0.0.1 , 10.0.0.0/24,, ')).toEqual(['10.0.0.1', '10.0.0.0/24']);
    expect(parseIpAllowlist('')).toEqual([]);
  });

  it('lists live keys, hiding revoked ones, with no secret material shown', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue([
      KEY,
      { ...KEY, id: 'key-2', name: 'Old Revoked', revokedAt: '2026-12-02T00:00:00Z' },
    ]);
    renderPage(ADMIN);
    await waitFor(() => expect(screen.getByText('Gate 1 Reader')).toBeTruthy());
    expect(screen.queryByText('Old Revoked')).toBeNull();
    expect(screen.getByText(/sc_live_a1b2c3d4\.\.\./)).toBeTruthy();
  });

  it('sends only allowlisted fields on create and wipes the secret on close', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue([]);
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      ...KEY,
      apiKey: 'sc_live_secretsecretsecretsecretsecretsecretsecretsecret',
    });
    renderPage(ADMIN);
    await waitFor(() => expect(screen.getByTestId('create-api-key-btn')).toBeTruthy());
    fireEvent.click(screen.getByTestId('create-api-key-btn'));
    fireEvent.change(screen.getByPlaceholderText(/Gate 1 Biometric/i), {
      target: { value: 'Gate 1 Reader' },
    });
    fireEvent.click(screen.getByTestId('submit-create-key-btn'));

    await waitFor(() => expect(screen.getByTestId('show-once-api-key-dialog')).toBeTruthy());
    const body = postSpy.mock.calls[0]?.[1] as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(
      ['isSandbox', 'name', 'rateLimitRpm', 'scopes'].sort(),
    );
    expect((screen.getByTestId('plaintext-api-key-value') as HTMLInputElement).value).toMatch(
      /^sc_live_/,
    );
    fireEvent.click(screen.getByTestId('close-show-once-dialog-btn'));
    expect(screen.queryByTestId('plaintext-api-key-value')).toBeNull();
  });

  it('revokes a key via DELETE and reloads fresh data', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue([KEY]);
    const delSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({ id: 'key-1' });
    renderPage(ADMIN);
    await waitFor(() => expect(screen.getByTestId('revoke-key-key-1')).toBeTruthy());
    fireEvent.click(screen.getByTestId('revoke-key-key-1'));
    fireEvent.click(screen.getByTestId('confirm-key-action-btn'));
    await waitFor(() => expect(delSpy).toHaveBeenCalledWith('/api/v1/integrations/api-keys/key-1'));
    await waitFor(() => expect(getSpy.mock.calls.length).toBeGreaterThanOrEqual(2));
  });

  it('rotates a key and shows the new secret once', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue([KEY]);
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      id: 'key-1',
      name: 'Gate 1 Reader',
      keyPrefix: 'sc_live_newprefix',
      newApiKey: 'sc_live_rotatedrotatedrotatedrotatedrotatedrotated',
    });
    renderPage(ADMIN);
    await waitFor(() => expect(screen.getByTestId('rotate-key-key-1')).toBeTruthy());
    fireEvent.click(screen.getByTestId('rotate-key-key-1'));
    fireEvent.click(screen.getByTestId('confirm-key-action-btn'));
    await waitFor(() => expect(screen.getByTestId('show-once-api-key-dialog')).toBeTruthy());
    expect(postSpy).toHaveBeenCalledWith('/api/v1/integrations/api-keys/key-1/rotate', {});
    expect((screen.getByTestId('plaintext-api-key-value') as HTMLInputElement).value).toMatch(
      /^sc_live_rotated/,
    );
  });
});
