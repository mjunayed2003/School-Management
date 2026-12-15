import { getServerRequestContext, serverFetchApi } from '@/lib/server-fetch';
import type { PlatformSmsTopupRequestRow, SmsTopupSummary } from './sms-topups-client';

export interface PlatformSmsTopupsInitialData {
  hydratedFromServer: boolean;
  items: PlatformSmsTopupRequestRow[];
  summary: SmsTopupSummary;
  page: number;
  totalPages: number;
  totalCount: number;
}

const EMPTY_SUMMARY: SmsTopupSummary = {
  pendingCount: 0,
  approvedCount: 0,
  rejectedCount: 0,
  pendingAmountPoisha: 0,
};

interface ListResponse {
  items?: PlatformSmsTopupRequestRow[];
  summary?: SmsTopupSummary;
  pagination?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
}

export async function fetchPlatformSmsTopupsInitialData(): Promise<PlatformSmsTopupsInitialData> {
  const ctx = await getServerRequestContext();
  if (!ctx.hasPlatformAuthCookie) {
    return {
      hydratedFromServer: false,
      items: [],
      summary: EMPTY_SUMMARY,
      page: 1,
      totalPages: 1,
      totalCount: 0,
    };
  }

  const res = await serverFetchApi<ListResponse>(
    '/platform/sms-topup-requests?page=1&limit=20&status=PENDING',
    ctx,
  );

  if (!res) {
    return {
      hydratedFromServer: false,
      items: [],
      summary: EMPTY_SUMMARY,
      page: 1,
      totalPages: 1,
      totalCount: 0,
    };
  }

  return {
    hydratedFromServer: true,
    items: res.items ?? [],
    summary: res.summary ?? EMPTY_SUMMARY,
    page: res.pagination?.page ?? 1,
    totalPages: res.pagination?.totalPages ?? 1,
    totalCount: res.pagination?.total ?? 0,
  };
}
