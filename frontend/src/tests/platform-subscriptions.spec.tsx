import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PlatformSubscriptionsClient } from '../app/(platform)/platform/subscriptions/_components/subscriptions-client';
import {
  buildDataSignature,
  mapRawSubscriptionsToRows,
} from '../app/(platform)/platform/subscriptions/_components/types';
import { apiClient, clearApiCache } from '../lib/api-client';

describe('Platform Subscriptions SSR, Caching & Contract Mapping', () => {
  afterEach(() => {
    cleanup();
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('maps backend slug and type fields accurately into SubscriptionRow', () => {
    const rows = mapRawSubscriptionsToRows([
      {
        id: 'sub-madrasa-1',
        tenantId: 't-madrasa-1',
        status: 'ACTIVE',
        billingCycle: 'ANNUAL',
        currentPeriodStart: '2026-01-01T00:00:00Z',
        currentPeriodEnd: '2027-01-01T00:00:00Z',
        tenant: {
          id: 't-madrasa-1',
          name: 'Al-Noor Madrasa',
          slug: 'al-noor',
          type: 'MADRASA',
        },
        planVersion: {
          version: 3,
          minimumMonthlyFeePoisha: 400000,
          plan: { name: 'Standard', nameBn: 'স্ট্যান্ডার্ড প্ল্যান' },
        },
      },
    ]);

    expect(rows[0]).toMatchObject({
      tenantName: 'Al-Noor Madrasa',
      subdomain: 'al-noor',
      institutionType: 'MADRASA',
      planName: 'স্ট্যান্ডার্ড প্ল্যান',
      planVersion: 3,
      billingCycle: 'ANNUAL',
      status: 'ACTIVE',
      monthlyAmountPoisha: 400000,
    });
  });

  it('makes zero API calls on mount when hydrated from SSR', () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue([]);

    const subscriptions = mapRawSubscriptionsToRows([
      {
        id: 'sub-1',
        tenantId: 't-1',
        status: 'ACTIVE',
        billingCycle: 'MONTHLY',
        currentPeriodStart: '2026-01-01T00:00:00Z',
        currentPeriodEnd: '2026-02-01T00:00:00Z',
        tenant: {
          name: 'Demo School',
          slug: 'demo-school',
          type: 'SCHOOL',
        },
        planVersion: {
          version: 1,
          minimumMonthlyFeePoisha: 300000,
          plan: { nameBn: 'বেসিক প্ল্যান' },
        },
      },
    ]);

    render(
      <PlatformSubscriptionsClient
        initialData={{
          hydratedFromServer: true,
          subscriptions,
          planRequests: [],
          subscriptionsSignature: buildDataSignature(subscriptions),
          planRequestsSignature: '[]',
        }}
      />,
    );

    expect(screen.getByText('Demo School')).toBeDefined();
    expect(screen.getByText(/demo-school/)).toBeDefined();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('reloads only changed plan requests on manual refresh and opens reject modal without window.prompt', async () => {
    const initialReq = {
      id: 'req-1',
      tenantId: 't-1',
      requestedPlan: 'PREMIUM',
      requestedType: 'SCHOOL',
      currentPlan: 'BASIC',
      currentType: 'SCHOOL',
      reason: 'Need online exams',
      status: 'PENDING' as const,
      createdAt: '2026-12-01T10:00:00Z',
      tenant: {
        id: 't-1',
        name: 'Test School',
        nameBn: 'টেস্ট স্কুল',
        subdomain: 'test-school',
        institutionType: 'SCHOOL',
        plan: 'BASIC',
      },
    };

    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue([initialReq]);
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({ ok: true });

    render(
      <PlatformSubscriptionsClient
        initialData={{
          hydratedFromServer: true,
          subscriptions: [],
          planRequests: [initialReq],
          subscriptionsSignature: '[]',
          planRequestsSignature: buildDataSignature([initialReq]),
        }}
      />,
    );

    // Click manual refresh -> fetches with bypassCache: true
    fireEvent.click(screen.getByRole('button', { name: /রিফ্রেশ/i }));
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/api/v1/platform/plan-requests', {
        bypassCache: true,
        skipAuthRefresh: true,
      });
    });

    // Click reject button inside the plan request table row -> opens inline modal
    const rejectButtons = screen.getAllByRole('button', { name: 'বাতিল' });
    fireEvent.click(rejectButtons[0]!);
    expect(screen.getByText('প্ল্যান অনুরোধ প্রত্যাখ্যান করুন')).toBeDefined();

    fireEvent.change(screen.getByLabelText(/প্রত্যাখ্যানের কারণ/i), {
      target: { value: 'বকেয়া বিল পরিশোধ করুন' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'প্রত্যাখ্যান নিশ্চিত করুন' }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/api/v1/platform/plan-requests/req-1/reject', {
        reviewNote: 'বকেয়া বিল পরিশোধ করুন',
      });
    });
  });

  it('sends the tenant actual institutionType when changing plan', async () => {
    const subscriptions = mapRawSubscriptionsToRows([
      {
        id: 'sub-m1',
        tenantId: 't-m1',
        status: 'ACTIVE',
        billingCycle: 'MONTHLY',
        currentPeriodStart: '2026-01-01T00:00:00Z',
        currentPeriodEnd: '2026-02-01T00:00:00Z',
        tenant: {
          name: 'Al-Noor Madrasa',
          slug: 'al-noor',
          type: 'MADRASA',
        },
        planVersion: {
          version: 1,
          minimumMonthlyFeePoisha: 300000,
          plan: { nameBn: 'স্ট্যান্ডার্ড' },
        },
      },
    ]);

    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({ ok: true });

    render(
      <PlatformSubscriptionsClient
        initialData={{
          hydratedFromServer: true,
          subscriptions,
          planRequests: [],
          subscriptionsSignature: buildDataSignature(subscriptions),
          planRequestsSignature: '[]',
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'প্ল্যান পরিবর্তন' }));
    fireEvent.click(screen.getByRole('button', { name: 'নির্ধারণ সংরক্ষণ করুন' }));

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/api/v1/platform/tenants/t-m1/plan-and-type', {
        plan: 'PREMIUM',
        institutionType: 'MADRASA',
      });
    });
  });
});
