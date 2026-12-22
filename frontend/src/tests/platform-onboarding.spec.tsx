import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PlatformOnboardingClient } from '../app/(platform)/platform/onboarding/_components/onboarding-client';
import { buildDataSignature } from '../app/(platform)/platform/onboarding/_components/types';
import { apiClient, clearApiCache } from '../lib/api-client';

describe('Platform Onboarding SSR, Caching & Modular Tabs', () => {
  afterEach(() => {
    cleanup();
    clearApiCache();
    vi.restoreAllMocks();
  });

  const sampleTenant = {
    tenantId: 't-onb-1',
    nameBn: 'নতুন মডেল স্কুল',
    subdomain: 'notun-model',
    institutionType: 'SCHOOL',
    progressPercent: 75,
    currentStep: 'SMS_WALLET',
    stepsCompleted: {
      branding: true,
      academicTemplate: true,
      gradingPolicy: true,
      feeStructure: true,
      dataImport: true,
      smsWallet: true,
      testNotification: false,
      goLiveReview: false,
    },
    goLiveRequested: false,
    goLiveApproved: false,
  };

  const sampleApp = {
    id: 'app-1',
    status: 'PENDING' as const,
    nameBn: 'পদ্মা উচ্চ বিদ্যালয়',
    nameEn: 'Padma High School',
    institutionType: 'SCHOOL',
    district: 'ঢাকা',
    studentCountEstimate: 450,
    contactName: 'রফিকুল ইসলাম',
    contactRole: 'প্রধান শিক্ষক',
    preferredPlan: 'STANDARD',
    createdAt: '2026-12-01T10:00:00Z',
  };

  it('makes zero API calls on mount when hydrated from SSR and switches tabs locally', () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue([]);

    render(
      <PlatformOnboardingClient
        initialData={{
          hydratedFromServer: true,
          onboardingTenants: [sampleTenant],
          demoTenants: [],
          applications: [sampleApp],
          onboardingSignature: buildDataSignature([sampleTenant]),
          demosSignature: '[]',
          applicationsSignature: buildDataSignature([sampleApp]),
        }}
      />,
    );

    expect(screen.getByText('নতুন মডেল স্কুল')).toBeDefined();
    expect(getSpy).not.toHaveBeenCalled();

    // Switch to applications tab -> still zero API calls
    fireEvent.click(screen.getByRole('button', { name: /নতুন আবেদনসমূহ/i }));
    expect(screen.getByText('পদ্মা উচ্চ বিদ্যালয়')).toBeDefined();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('refreshes all onboarding endpoints with bypassCache: true on manual refresh', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (path: string) => {
      if (path.includes('/applications')) {
        return { items: [sampleApp], pagination: { total: 1 } };
      }
      return [];
    });

    render(
      <PlatformOnboardingClient
        initialData={{
          hydratedFromServer: true,
          onboardingTenants: [sampleTenant],
          demoTenants: [],
          applications: [],
          onboardingSignature: buildDataSignature([sampleTenant]),
          demosSignature: '[]',
          applicationsSignature: '[]',
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /রিফ্রেশ/i }));

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/api/v1/platform/applications?limit=50', {
        bypassCache: true,
        skipAuthRefresh: true,
      });
      expect(getSpy).toHaveBeenCalledWith('/api/v1/platform/onboarding/tenants?limit=50', {
        bypassCache: true,
        skipAuthRefresh: true,
      });
      expect(getSpy).toHaveBeenCalledWith('/api/v1/platform/onboarding/demos?limit=50', {
        bypassCache: true,
        skipAuthRefresh: true,
      });
    });
  });
});
