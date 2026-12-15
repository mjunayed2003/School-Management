import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from '../lib/auth/auth-context';
import { PlatformProvider } from '../lib/platform/platform-context';
import { PlatformLayoutInner } from '../components/platform/platform-layout-inner';
import { PlatformOverviewClient } from '../app/(platform)/platform/_components/platform-overview-client';
import { apiClient, clearApiCache } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/platform',
  useSearchParams: () => new URLSearchParams(),
}));

function AuthProbe() {
  const { user } = useAuth();
  return <div data-testid="auth-probe">{user ? `${user.role}:${user.email}` : 'anon'}</div>;
}

describe('SSR Hydration & No Redundant / Looping API Calls', () => {
  afterEach(() => {
    cleanup();
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('never loops GET /api/v1/auth/me for SUPER_ADMIN without enabledFeatures', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      user: {
        id: 'sa-1',
        email: 'root@smartcampus.gov.bd',
        fullName: 'Platform Super Administrator',
        role: 'SUPER_ADMIN',
        permissions: ['*'],
      },
    });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-probe').textContent).toBe(
        'SUPER_ADMIN:root@smartcampus.gov.bd',
      );
    });

    // Wait a tick to ensure no second effect re-fires
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });

    expect(getSpy).toHaveBeenCalledTimes(1);
  });

  it('makes zero /api/v1/auth/me calls when hydrated from SSR (logged-in or logged-out)', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({ user: null });

    render(
      <AuthProvider initialUser={null} hydratedFromServer={true}>
        <AuthProbe />
      </AuthProvider>,
    );

    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(screen.getByTestId('auth-probe').textContent).toBe('anon');
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('PlatformLayoutInner makes zero API calls on mount when SSR-hydrated and refreshes only on mutation event', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
      if (path.includes('applications')) {
        return { items: [], pagination: { total: 3 } };
      }
      return { summary: { pendingCount: 2 } };
    });

    render(
      <PlatformProvider>
        <PlatformLayoutInner
          initialPendingAppsCount={1}
          initialPendingSmsTopupsCount={4}
          countsHydratedFromServer={true}
        >
          <div>Platform Content</div>
        </PlatformLayoutInner>
      </PlatformProvider>,
    );

    expect(getSpy).not.toHaveBeenCalled();

    // Dispatch mutation event -> refreshes badge counts once
    await act(async () => {
      window.dispatchEvent(new Event('platform:counts-changed'));
    });

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledTimes(2);
    });
  });

  it('PlatformOverviewClient makes zero API calls on mount when hydrated from SSR', () => {
    const getSpy = vi
      .spyOn(apiClient, 'get')
      .mockResolvedValue({ items: [], pagination: { total: 0 } });

    render(
      <PlatformOverviewClient
        initialData={{
          hydratedFromServer: true,
          totalInstitutionsCount: 12,
          totalApplicationsCount: 5,
          recentApplications: null,
        }}
      />,
    );

    expect(getSpy).not.toHaveBeenCalled();
  });
});
