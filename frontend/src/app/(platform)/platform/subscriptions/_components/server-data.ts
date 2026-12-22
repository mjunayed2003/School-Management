import { getServerRequestContext, serverFetchApi } from '@/lib/server-fetch';
import {
  buildDataSignature,
  mapRawSubscriptionsToRows,
  type LivePlanRequest,
  type PlatformSubscriptionsInitialData,
  type RawTenantSubscription,
} from './types';

export type {
  LivePlanRequest,
  PlatformSubscriptionsInitialData,
  RawTenantSubscription,
  SubscriptionRow,
  SubscriptionStatus,
} from './types';

export async function fetchPlatformSubscriptionsInitialData(): Promise<PlatformSubscriptionsInitialData> {
  const ctx = await getServerRequestContext();
  if (!ctx.hasPlatformAuthCookie) {
    return {
      hydratedFromServer: false,
      subscriptions: [],
      planRequests: [],
      subscriptionsSignature: '[]',
      planRequestsSignature: '[]',
    };
  }

  const [subsRes, requestsRes] = await Promise.all([
    serverFetchApi<RawTenantSubscription[]>('/platform/subscriptions/tenants', ctx),
    serverFetchApi<LivePlanRequest[]>('/platform/plan-requests', ctx),
  ]);

  if (!Array.isArray(subsRes) && !Array.isArray(requestsRes)) {
    return {
      hydratedFromServer: false,
      subscriptions: [],
      planRequests: [],
      subscriptionsSignature: '[]',
      planRequestsSignature: '[]',
    };
  }

  const subscriptions = Array.isArray(subsRes) ? mapRawSubscriptionsToRows(subsRes) : [];
  const planRequests = Array.isArray(requestsRes) ? requestsRes : [];

  return {
    hydratedFromServer: true,
    subscriptions,
    planRequests,
    subscriptionsSignature: buildDataSignature(subscriptions),
    planRequestsSignature: buildDataSignature(planRequests),
  };
}
