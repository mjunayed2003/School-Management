import { getServerRequestContext, serverFetchApi } from '@/lib/server-fetch';
import {
  buildDataSignature,
  mapRawTenantsToRows,
  type PlatformTenantsInitialData,
  type PlatformTenantsListResponse,
} from './types';

export type {
  InstitutionType,
  PlanTier,
  PlatformTenantsInitialData,
  PlatformTenantsListResponse,
  RawTenantItem,
  TenantDisplayStatus,
  TenantRow,
} from './types';

export async function fetchPlatformTenantsInitialData(): Promise<PlatformTenantsInitialData> {
  const ctx = await getServerRequestContext();
  if (!ctx.hasPlatformAuthCookie) {
    return {
      hydratedFromServer: false,
      tenants: [],
      tenantsSignature: '[]',
    };
  }

  const res = await serverFetchApi<PlatformTenantsListResponse>('/platform/tenants?limit=100', ctx);

  if (!res || !Array.isArray(res.items)) {
    return {
      hydratedFromServer: false,
      tenants: [],
      tenantsSignature: '[]',
    };
  }

  const tenants = mapRawTenantsToRows(res.items);

  return {
    hydratedFromServer: true,
    tenants,
    tenantsSignature: buildDataSignature(tenants),
  };
}
