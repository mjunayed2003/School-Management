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

export type SmsTopupPaymentMethod = 'BKASH' | 'NAGAD' | 'ROCKET' | 'BANK';

export type SmsTopupRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface SmsTopupRequestItem {
  id: string;
  tenantId: string;
  requestedBy: string;
  amountPoisha: number;
  paymentMethod: SmsTopupPaymentMethod;
  transactionId: string;
  senderNumberMasked: string | null;
  hasPaymentProof: boolean;
  proofMimeType: string | null;
  proofSizeBytes: number | null;
  note: string | null;
  status: SmsTopupRequestStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SmsTopupProofUrlResponse {
  url: string;
  expiresInSeconds: number;
  mimeType: string;
  sizeBytes: number | null;
  provider: 'r2' | 'local';
}

export interface PlatformSmsTopupRequestItem extends SmsTopupRequestItem {
  senderNumber: string | null;
  tenant: {
    id: string;
    name: string;
    nameBn: string | null;
    subdomain: string;
  };
}

export interface SmsTopupSummaryStats {
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  pendingAmountPoisha: number;
}
