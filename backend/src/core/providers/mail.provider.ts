import { Injectable } from '@nestjs/common';
import { appLogger } from '../logging/pino.logger.js';

export interface SendMailOptions {
  to: string;
  subject: string;
  text?: string;
  html?: string;
}

export interface MailProvider {
  sendMail(options: SendMailOptions): Promise<{ messageId: string }>;
}

export const MAIL_PROVIDER = 'MAIL_PROVIDER';

@Injectable()
export class FakeMailProvider implements MailProvider {
  async sendMail(options: SendMailOptions): Promise<{ messageId: string }> {
    const messageId = `fake-mail-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    appLogger.info(
      {
        provider: 'FakeMailProvider',
        messageId,
        to: options.to,
        subject: options.subject,
      },
      `[DEV FAKE MAIL] To: ${options.to} | Subject: "${options.subject}"`,
    );
    return { messageId };
  }
}
