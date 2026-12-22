import { getServerRequestContext, serverFetchApi } from '@/lib/server-fetch';
import {
  buildDataSignature,
  type DemoTenantRow,
  type OnboardingTenantRow,
  type PlatformApplicationsListResponse,
  type PlatformOnboardingInitialData,
} from './types';

export type {
  DemoTenantRow,
  OnboardingTab,
  OnboardingTenantRow,
  PlatformApplication,
  PlatformOnboardingInitialData,
} from './types';

export async function fetchPlatformOnboardingInitialData(): Promise<PlatformOnboardingInitialData> {
  const ctx = await getServerRequestContext();
  if (!ctx.hasPlatformAuthCookie) {
    return {
      hydratedFromServer: false,
      onboardingTenants: [],
      demoTenants: [],
      applications: [],
      onboardingSignature: '[]',
      demosSignature: '[]',
      applicationsSignature: '[]',
    };
  }

  const [appsRes, tenantsRes, demosRes] = await Promise.all([
    serverFetchApi<PlatformApplicationsListResponse>('/platform/applications?limit=50', ctx),
    serverFetchApi<OnboardingTenantRow[]>('/platform/onboarding/tenants?limit=50', ctx),
    serverFetchApi<DemoTenantRow[]>('/platform/onboarding/demos?limit=50', ctx),
  ]);

  if (!appsRes && !tenantsRes && !demosRes) {
    return {
      hydratedFromServer: false,
      onboardingTenants: [],
      demoTenants: [],
      applications: [],
      onboardingSignature: '[]',
      demosSignature: '[]',
      applicationsSignature: '[]',
    };
  }

  const applications = Array.isArray(appsRes?.items) ? appsRes.items : [];
  const onboardingTenants = Array.isArray(tenantsRes) ? tenantsRes : [];
  const demoTenants = Array.isArray(demosRes) ? demosRes : [];

  return {
    hydratedFromServer: true,
    onboardingTenants,
    demoTenants,
    applications,
    onboardingSignature: buildDataSignature(onboardingTenants),
    demosSignature: buildDataSignature(demoTenants),
    applicationsSignature: buildDataSignature(applications),
  };
}
