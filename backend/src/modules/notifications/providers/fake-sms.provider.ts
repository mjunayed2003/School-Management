import crypto from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { appLogger } from '../../../core/logging/pino.logger.js';
import type { DeliveryCallbackResult } from '../notifications.types.js';
import type { SmsProvider, SmsSendOptions, SmsSendResponse } from './sms-provider.interface.js';

@Injectable()
export class FakeSmsProvider implements SmsProvider {
  readonly providerName = 'FAKE_SMS';
  private readonly webhookSecret = 'fake-webhook-signing-secret-key-32chars';

  async sendSms(options: SmsSendOptions): Promise<SmsSendResponse> {
    const maskedPhone =
      options.recipient.length > 7
        ? `${options.recipient.substring(0, 5)}****${options.recipient.substring(options.recipient.length - 2)}`
        : '****';

    appLogger.info(
      {
        provider: this.providerName,
        recipient: maskedPhone,
        isMasking: options.isMasking,
        senderId: options.senderId ?? 'DEFAULT',
        idempotencyKey: options.idempotencyKey,
      },
      '[FakeSmsProvider] Simulated SMS send',
    );

    const providerMessageId = `fake_msg_${crypto.randomBytes(8).toString('hex')}`;

    return {
      providerMessageId,
      status: 'SENT',
      rawResponse: {
        success: true,
        messageId: providerMessageId,
        simulatedAt: new Date().toISOString(),
      },
    };
  }

  verifyDeliverySignature(payload: unknown, signatureHeader?: string): boolean {
    if (!signatureHeader) {
      return false;
    }

    try {
      const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload ?? {});
      const expectedSig = crypto
        .createHmac('sha256', this.webhookSecret)
        .update(payloadString)
        .digest('hex');

      const sigBuf = Buffer.from(signatureHeader, 'hex');
      const expectedBuf = Buffer.from(expectedSig, 'hex');

      if (sigBuf.length !== expectedBuf.length) {
        return false;
      }
      return crypto.timingSafeEqual(sigBuf, expectedBuf);
    } catch {
      return false;
    }
  }

  parseDeliveryReport(payload: unknown): DeliveryCallbackResult {
    const data = (payload as Record<string, unknown>) ?? {};
    const providerMessageId = String(data['messageId'] ?? data['id'] ?? 'unknown');
    const rawStatus = String(data['status'] ?? '').toUpperCase();
    const status = rawStatus === 'DELIVERED' || rawStatus === 'SUCCESS' ? 'DELIVERED' : 'FAILED';

    return {
      providerMessageId,
      status,
      errorCode: data['errorCode'] ? String(data['errorCode']) : undefined,
      deliveredAt: new Date(),
      rawPayload: payload,
    };
  }
}
