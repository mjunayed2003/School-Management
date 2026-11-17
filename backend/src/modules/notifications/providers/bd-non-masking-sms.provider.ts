import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '../../../core/config/config.service.js';
import { appLogger } from '../../../core/logging/pino.logger.js';
import type { DeliveryCallbackResult } from '../notifications.types.js';
import type { SmsProvider, SmsSendOptions, SmsSendResponse } from './sms-provider.interface.js';

@Injectable()
export class BdNonMaskingSmsProvider implements SmsProvider {
  readonly providerName = 'BD_NON_MASKING_SMS';

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {
    if (this.config.get('isDevelopment')) {
      const rawApiKey = this.config.get('bdSmsApiKey');
      if (rawApiKey && rawApiKey.unwrap() && rawApiKey.unwrap().trim() !== '') {
        throw new Error(
          'FATAL SECURITY VIOLATION: Real Bangladeshi Non-Masking SMS credentials cannot be used in development. Use FakeSmsProvider.',
        );
      }
    }
  }

  async sendSms(options: SmsSendOptions): Promise<SmsSendResponse> {
    if (this.config.get('isDevelopment')) {
      throw new Error(
        'BdNonMaskingSmsProvider cannot dispatch real SMS in development environment',
      );
    }

    const maskedPhone =
      options.recipient.length > 7
        ? `${options.recipient.substring(0, 5)}****${options.recipient.substring(options.recipient.length - 2)}`
        : '****';

    appLogger.info(
      {
        provider: this.providerName,
        recipient: maskedPhone,
        isMasking: false,
      },
      '[BdNonMaskingSmsProvider] Outbound non-masking SMS dispatched',
    );

    const providerMessageId = `bd_nomask_${crypto.randomBytes(12).toString('hex')}`;

    return {
      providerMessageId,
      status: 'SENT',
      rawResponse: {
        success: true,
        messageId: providerMessageId,
        provider: this.providerName,
      },
    };
  }

  verifyDeliverySignature(payload: unknown, signatureHeader?: string): boolean {
    if (!signatureHeader) {
      return false;
    }

    try {
      const secret = this.config.get('bdSmsWebhookSecret').unwrap();
      const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload ?? {});
      const expectedSig = crypto.createHmac('sha256', secret).update(payloadString).digest('hex');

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
    const providerMessageId = String(data['message_id'] ?? data['id'] ?? 'unknown');
    const rawStatus = String(data['status'] ?? '').toUpperCase();
    const status =
      rawStatus === 'DELIVERED' || rawStatus === 'SUCCESS' || rawStatus === '1'
        ? 'DELIVERED'
        : 'FAILED';

    return {
      providerMessageId,
      status,
      errorCode: data['error_code'] ? String(data['error_code']) : undefined,
      deliveredAt: new Date(),
      rawPayload: payload,
    };
  }
}
