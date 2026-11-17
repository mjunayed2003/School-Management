export type NotificationChannel = 'SMS' | 'EMAIL';

export type NotificationStatus =
  'QUEUED' | 'SENDING' | 'SENT' | 'DELIVERED' | 'FAILED' | 'CANCELLED' | 'BOUNCED';

export type SmsLedgerEntryType = 'TOPUP' | 'DEBIT' | 'REFUND' | 'RESERVATION_RELEASE';

export interface SendSmsRequest {
  recipient: string;
  message: string;
  isMasking?: boolean | undefined;
  senderId?: string | undefined;
  idempotencyKey?: string | undefined;
  isOtp?: boolean | undefined;
  metadata?: Record<string, unknown> | undefined;
}

export interface SendTemplatedSmsRequest {
  recipient: string;
  templateCode: string;
  language?: string | undefined;
  variables: Record<string, string | number>;
  isMasking?: boolean | undefined;
  senderId?: string | undefined;
  idempotencyKey?: string | undefined;
  isOtp?: boolean | undefined;
  metadata?: Record<string, unknown> | undefined;
}

export interface SendEmailRequest {
  recipient: string;
  subject: string;
  body: string;
  isHtml?: boolean | undefined;
  idempotencyKey?: string | undefined;
  metadata?: Record<string, unknown> | undefined;
}

export interface NotificationResult {
  id: string;
  status: NotificationStatus;
  channel: NotificationChannel;
  recipient: string;
  segmentCount: number;
  costPoisha: number;
  idempotencyKey: string;
  provider: string;
  providerMessageId?: string | null | undefined;
  errorMessage?: string | null | undefined;
  createdAt: string;
}

export interface WalletSummary {
  walletId: string;
  tenantId: string;
  balancePoisha: number;
  currency: string;
  lowBalanceThresholdPoisha: number;
  isAutoTopupEnabled: boolean;
}

export interface WalletLedgerItem {
  id: string;
  amountPoisha: number;
  balanceAfterPoisha: number;
  type: SmsLedgerEntryType;
  description: string;
  idempotencyKey?: string | null | undefined;
  referenceType?: string | null | undefined;
  referenceId?: string | null | undefined;
  createdAt: string;
}

export interface DeliveryCallbackResult {
  providerMessageId: string;
  status: 'DELIVERED' | 'FAILED';
  errorCode?: string | undefined;
  deliveredAt?: Date | undefined;
  rawPayload: unknown;
}
