import type { DeliveryCallbackResult, NotificationStatus } from '../notifications.types.js';

export interface SmsSendOptions {
  recipient: string; // E.164 normalized
  message: string;
  senderId?: string | undefined;
  isMasking: boolean;
  idempotencyKey: string;
}

export interface SmsSendResponse {
  providerMessageId: string;
  status: NotificationStatus;
  rawResponse?: unknown;
}

export interface SmsProvider {
  readonly providerName: string;

  /**
   * Sends an outbound SMS through the provider gateway.
   */
  sendSms(options: SmsSendOptions): Promise<SmsSendResponse>;

  /**
   * Cryptographically verifies the incoming delivery status callback signature.
   */
  verifyDeliverySignature(payload: unknown, signatureHeader?: string): boolean;

  /**
   * Parses vendor-specific webhook payload into a normalized DeliveryCallbackResult.
   */
  parseDeliveryReport(payload: unknown): DeliveryCallbackResult;
}
