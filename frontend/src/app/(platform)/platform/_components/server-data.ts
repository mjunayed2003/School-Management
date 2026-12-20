import { getServerRequestContext, serverFetchApi } from '@/lib/server-fetch';
import {
  mapApplicationsToDisplayRows,
  mapAuditLogsToActivities,
  type LiveApplicationItem,
  type PlatformOverviewInitialData,
  type PlatformStatsSummary,
} from './types';

export type {
  DisplayApplicationRow,
  LiveApplicationItem,
  PlatformActivityItem,
  PlatformOverviewInitialData,
  PlatformStatsSummary,
} from './types';

export async function fetchPlatformOverviewInitialData(): Promise<PlatformOverviewInitialData> {
  const ctx = await getServerRequestContext();
  if (!ctx.hasPlatformAuthCookie) {
    return {
      hydratedFromServer: false,
      totalInstitutionsCount: null,
      totalApplicationsCount: null,
      recentApplications: [],
      recentActivities: [],
      stats: null,
    };
  }

  const [appsRes, tenantsRes, statsRes, auditRes] = await Promise.all([
    serverFetchApi<{ items?: LiveApplicationItem[]; pagination?: { total?: number } }>(
      '/platform/applications?limit=5',
      ctx,
    ),
    serverFetchApi<{ items?: unknown[]; pagination?: { total?: number } }>(
      '/platform/tenants?limit=1',
      ctx,
    ),
    serverFetchApi<PlatformStatsSummary>('/platform/stats', ctx),
    serverFetchApi<{
      items?: Array<{
        id: string;
        action: string;
        entityType: string;
        actorRole?: string | null;
        tenant?: { name?: string | null } | null;
        createdAt: string;
      }>;
    }>('/platform/audit?limit=5', ctx),
  ]);

  if (!appsRes && !tenantsRes && !statsRes && !auditRes) {
    return {
      hydratedFromServer: false,
      totalInstitutionsCount: null,
      totalApplicationsCount: null,
      recentApplications: [],
      recentActivities: [],
      stats: null,
    };
  }

  return {
    hydratedFromServer: true,
    totalInstitutionsCount: statsRes?.tenants?.total ?? tenantsRes?.pagination?.total ?? 0,
    totalApplicationsCount: appsRes?.pagination?.total ?? statsRes?.applications?.total ?? 0,
    recentApplications: appsRes?.items ? mapApplicationsToDisplayRows(appsRes.items) : [],
    recentActivities: auditRes?.items ? mapAuditLogsToActivities(auditRes.items) : [],
    stats: statsRes ?? null,
  };
}
