import { getServerRequestContext, serverFetchApi } from '@/lib/server-fetch';
import {
  extractList,
  type NotificationLogItem,
  type SmsTemplateItem,
  type SmsTopupRequestItem,
  type WalletLedgerEntry,
  type WalletSummary,
} from './types';

export interface NotificationsInitialData {
  hydratedFromServer: boolean;
  walletBalancePoisha: number;
  ledgerHistory: WalletLedgerEntry[];
  topupRequests: SmsTopupRequestItem[];
  templates: SmsTemplateItem[];
  sendLogs: NotificationLogItem[];
}

export async function fetchNotificationsInitialData(): Promise<NotificationsInitialData> {
  const ctx = await getServerRequestContext();
  if (!ctx.hasAccessCookie) {
    return {
      hydratedFromServer: false,
      walletBalancePoisha: 0,
      ledgerHistory: [],
      topupRequests: [],
      templates: [],
      sendLogs: [],
    };
  }

  const [walletRes, ledgerRes, requestsRes, templatesRes, logsRes] = await Promise.all([
    serverFetchApi<WalletSummary>('/notifications/wallet', ctx),
    serverFetchApi<WalletLedgerEntry[] | { items?: WalletLedgerEntry[] }>(
      '/notifications/wallet/ledger?limit=20',
      ctx,
    ),
    serverFetchApi<SmsTopupRequestItem[] | { items?: SmsTopupRequestItem[] }>(
      '/notifications/wallet/topup-requests?limit=20',
      ctx,
    ),
    serverFetchApi<SmsTemplateItem[]>('/notifications/templates', ctx),
    serverFetchApi<NotificationLogItem[]>('/notifications/logs?limit=50', ctx),
  ]);

  const anySucceeded = Boolean(
    walletRes !== null ||
    ledgerRes !== null ||
    requestsRes !== null ||
    templatesRes !== null ||
    logsRes !== null,
  );

  return {
    hydratedFromServer: anySucceeded,
    walletBalancePoisha: walletRes?.balancePoisha ?? 0,
    ledgerHistory: ledgerRes ? extractList<WalletLedgerEntry>(ledgerRes) : [],
    topupRequests: requestsRes ? extractList<SmsTopupRequestItem>(requestsRes) : [],
    templates: templatesRes ? extractList<SmsTemplateItem>(templatesRes) : [],
    sendLogs: logsRes ? extractList<NotificationLogItem>(logsRes) : [],
  };
}
