import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PlatformProvider } from '../lib/platform/platform-context';
import { PlatformTenantsClient } from '../app/(platform)/platform/tenants/_components/tenants-client';
import {
  buildDataSignature,
  mapRawTenantsToRows,
} from '../app/(platform)/platform/tenants/_components/types';
import { apiClient, clearApiCache } from '../lib/api-client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/platform/tenants',
  useSearchParams: () => new URLSearchParams(),
}));

describe('Platform Tenants SSR, Caching & Contract Mapping', () => {
  afterEach(() => {
    cleanup();
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('maps backend tenant fields accurately including slug fallback', () => {
    const rows = mapRawTenantsToRows([
      {
        id: 't-1',
        name: 'Al-Noor Madrasa',
        nameBn: 'আল-নূর মাদ্রাসা',
        nameEn: 'Al-Noor Madrasa',
        institutionType: 'MADRASA',
        plan: 'PREMIUM',
        slug: 'al-noor',
        status: 'ACTIVE',
        _count: { users: 42 },
        createdAt: '2026-01-10T10:00:00Z',
      },
    ]);

    expect(rows[0]).toMatchObject({
      id: 't-1',
      nameBn: 'আল-নূর মাদ্রাসা',
      institutionType: 'MADRASA',
      plan: 'PREMIUM',
      subdomain: 'al-noor',
      status: 'ACTIVE',
      studentsCount: 42,
    });
  });

  it('makes zero API calls on mount when hydrated from SSR', () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({ items: [] });

    const tenants = mapRawTenantsToRows([
      {
        id: 't-1',
        nameBn: 'ঢাকা আইডিয়াল স্কুল',
        nameEn: 'Dhaka Ideal School',
        institutionType: 'SCHOOL',
        plan: 'STANDARD',
        subdomain: 'dhaka-ideal',
        status: 'ACTIVE',
      },
    ]);

    render(
      <PlatformProvider>
        <PlatformTenantsClient
          initialData={{
            hydratedFromServer: true,
            tenants,
            tenantsSignature: buildDataSignature(tenants),
          }}
        />
      </PlatformProvider>,
    );

    expect(screen.getByText('ঢাকা আইডিয়াল স্কুল')).toBeDefined();
    expect(screen.getByText(/dhaka-ideal/)).toBeDefined();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('refreshes with bypassCache on manual refresh and updates state only when data changes', async () => {
    const initial = mapRawTenantsToRows([
      {
        id: 't-1',
        nameBn: 'ঢাকা স্কুল',
        nameEn: 'Dhaka School',
        institutionType: 'SCHOOL',
        plan: 'STANDARD',
        subdomain: 'dhaka-school',
        status: 'ACTIVE',
      },
    ]);

    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      items: [
        {
          id: 't-1',
          nameBn: 'ঢাকা স্কুল',
          nameEn: 'Dhaka School',
          institutionType: 'SCHOOL',
          plan: 'STANDARD',
          subdomain: 'dhaka-school',
          status: 'ACTIVE',
        },
        {
          id: 't-2',
          nameBn: 'চট্টগ্রাম কলেজ',
          nameEn: 'Chattogram College',
          institutionType: 'COLLEGE',
          plan: 'PREMIUM',
          subdomain: 'ctg-college',
          status: 'ACTIVE',
        },
      ],
    });

    render(
      <PlatformProvider>
        <PlatformTenantsClient
          initialData={{
            hydratedFromServer: true,
            tenants: initial,
            tenantsSignature: buildDataSignature(initial),
          }}
        />
      </PlatformProvider>,
    );

    expect(screen.queryByText('চট্টগ্রাম কলেজ')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /রিফ্রেশ/i }));

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/api/v1/platform/tenants?limit=100', {
        bypassCache: true,
        skipAuthRefresh: true,
      });
      expect(screen.getByText('চট্টগ্রাম কলেজ')).toBeDefined();
    });
  });

  it('filters tenants locally without making any extra API call', () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({ items: [] });

    const tenants = mapRawTenantsToRows([
      {
        id: 't-1',
        nameBn: 'ঢাকা স্কুল',
        nameEn: 'Dhaka School',
        institutionType: 'SCHOOL',
        plan: 'STANDARD',
        subdomain: 'dhaka-school',
        status: 'ACTIVE',
      },
      {
        id: 't-2',
        nameBn: 'মিরপুর মাদ্রাসা',
        nameEn: 'Mirpur Madrasa',
        institutionType: 'MADRASA',
        plan: 'BASIC',
        subdomain: 'mirpur-madrasa',
        status: 'SUSPENDED',
      },
    ]);

    render(
      <PlatformProvider>
        <PlatformTenantsClient
          initialData={{
            hydratedFromServer: true,
            tenants,
            tenantsSignature: buildDataSignature(tenants),
          }}
        />
      </PlatformProvider>,
    );

    fireEvent.change(screen.getByPlaceholderText(/নাম বা সাবডোমেইন অনুসন্ধান/i), {
      target: { value: 'মিরপুর' },
    });

    expect(screen.getByText('মিরপুর মাদ্রাসা')).toBeDefined();
    expect(screen.queryByText('ঢাকা স্কুল')).toBeNull();
    expect(getSpy).not.toHaveBeenCalled();
  });
});
