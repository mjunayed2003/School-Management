import type { CurrentUser } from '@/lib/auth/types';
import {
  fetchServerCurrentUser,
  getServerRequestContext,
  serverFetchApi,
} from '@/lib/server-fetch';

export interface PlatformLayoutInitialData {
  hydratedFromServer: boolean;
  user: CurrentUser | null;
  pendingAppsCount: number | null;
  pendingSmsTopupsCount: number | null;
}

export async function fetchPlatformLayoutInitialData(): Promise<PlatformLayoutInitialData> {
  const ctx = await getServerRequestContext();

  if (!ctx.hasPlatformAuthCookie) {
    return {
      hydratedFromServer: true,
      user: null,
      pendingAppsCount: null,
      pendingSmsTopupsCount: null,
    };
  }

  const [authResult, appsRes, smsTopupsRes] = await Promise.all([
    fetchServerCurrentUser(ctx),
    serverFetchApi<{ pagination?: { total?: number } }>(
      '/platform/applications?status=PENDING&limit=1',
      ctx,
    ),
    serverFetchApi<{ summary?: { pendingCount?: number } }>(
      '/platform/sms-topup-requests?status=PENDING&limit=1',
      ctx,
    ),
  ]);

  return {
    hydratedFromServer: true,
    user: authResult.user,
    pendingAppsCount: appsRes?.pagination?.total ?? null,
    pendingSmsTopupsCount: smsTopupsRes?.summary?.pendingCount ?? null,
  };
}
