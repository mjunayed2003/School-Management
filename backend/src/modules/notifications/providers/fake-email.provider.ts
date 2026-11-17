import crypto from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { appLogger } from '../../../core/logging/pino.logger.js';
import type {
  EmailProvider,
  EmailSendOptions,
  EmailSendResponse,
} from './email-provider.interface.js';

@Injectable()
export class FakeEmailProvider implements EmailProvider {
  readonly providerName = 'FAKE_EMAIL';

  async sendEmail(options: EmailSendOptions): Promise<EmailSendResponse> {
    const maskedRecipient = options.recipient.replace(
      /^(.)(.*)(@.*)$/,
      (_, a, b, c) => `${a}${'*'.repeat(Math.max(1, b.length))}${c}`,
    );

    appLogger.info(
      {
        provider: this.providerName,
        recipient: maskedRecipient,
        subject: options.subject,
        idempotencyKey: options.idempotencyKey,
      },
      '[FakeEmailProvider] Simulated Email dispatch',
    );

    const providerMessageId = `fake_email_${crypto.randomBytes(8).toString('hex')}`;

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
}
