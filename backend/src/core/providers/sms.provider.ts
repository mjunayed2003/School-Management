import { Injectable } from '@nestjs/common';
import { appLogger } from '../logging/pino.logger.js';

export interface SendSmsOptions {
  recipient: string;
  message: string;
}

export interface SmsProvider {
  sendSms(options: SendSmsOptions): Promise<{ messageId: string }>;
}

export const SMS_PROVIDER = 'SMS_PROVIDER';

@Injectable()
export class FakeSmsProvider implements SmsProvider {
  async sendSms(options: SendSmsOptions): Promise<{ messageId: string }> {
    const messageId = `fake-sms-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    appLogger.info(
      {
        provider: 'FakeSmsProvider',
        messageId,
        recipient: options.recipient,
      },
      `[DEV FAKE SMS] To: ${options.recipient} | Body: "${options.message}"`,
    );
    return { messageId };
  }
}
