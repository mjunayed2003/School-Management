import { getServerRequestContext, serverFetchApi } from '@/lib/server-fetch';
import {
  mapApplicationsToDisplayRows,
  type LiveApplicationItem,
  type PlatformOverviewInitialData,
} from './types';

export type {
  DisplayApplicationRow,
  LiveApplicationItem,
  PlatformOverviewInitialData,
} from './types';

export async function fetchPlatformOverviewInitialData(): Promise<PlatformOverviewInitialData> {
  const ctx = await getServerRequestContext();
  if (!ctx.hasPlatformAuthCookie) {
    return {
      hydratedFromServer: false,
      totalInstitutionsCount: null,
      totalApplicationsCount: null,
      recentApplications: null,
    };
  }

  const [appsRes, tenantsRes] = await Promise.all([
    serverFetchApi<{ items?: LiveApplicationItem[]; pagination?: { total?: number } }>(
      '/platform/applications?limit=5',
      ctx,
    ),
    serverFetchApi<{ items?: unknown[]; pagination?: { total?: number } }>(
      '/platform/tenants?limit=1',
      ctx,
    ),
  ]);

  if (!appsRes && !tenantsRes) {
    return {
      hydratedFromServer: false,
      totalInstitutionsCount: null,
      totalApplicationsCount: null,
      recentApplications: null,
    };
  }

  return {
    hydratedFromServer: true,
    totalInstitutionsCount: tenantsRes?.pagination?.total ?? null,
    totalApplicationsCount: appsRes?.pagination?.total ?? null,
    recentApplications:
      appsRes?.items && appsRes.items.length > 0
        ? mapApplicationsToDisplayRows(appsRes.items)
        : null,
  };
}
