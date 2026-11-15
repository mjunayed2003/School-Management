import { Injectable } from '@nestjs/common';
import { appLogger } from '../../core/logging/pino.logger.js';

export interface SendMailOptions {
  to: string;
  subject: string;
  template: 'invitation' | 'password-reset';
  data: Record<string, string>;
}

@Injectable()
export class FakeMailService {
  /**
   * Logs email to console in development. Never sends real network traffic.
   */
  async sendMail(options: SendMailOptions): Promise<void> {
    appLogger.info(
      {
        mail: {
          to: options.to,
          subject: options.subject,
          template: options.template,
        },
      },
      `[DEV FAKE MAIL] Sent "${options.subject}" to ${options.to}`,
    );

    // Also output human-readable debug info in development console
    if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
      console.log('----------------------------------------------------');
      console.log(`[FAKE MAIL DISPATCHER] To: ${options.to}`);
      console.log(`Subject: ${options.subject}`);
      console.log(`Template: ${options.template}`);
      console.log('Data:', options.data);
      console.log('----------------------------------------------------');
    }
  }
}
