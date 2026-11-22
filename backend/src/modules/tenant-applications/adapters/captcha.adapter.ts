import { Injectable } from '@nestjs/common';
import { appLogger } from '../../../core/logging/pino.logger.js';

export interface CaptchaAdapter {
  verifyToken(token: string, clientIp?: string): Promise<boolean>;
}

@Injectable()
export class DevFakeCaptchaAdapter implements CaptchaAdapter {
  async verifyToken(token: string, clientIp?: string): Promise<boolean> {
    if (!token || typeof token !== 'string') {
      return false;
    }

    const trimmed = token.trim();
    if (
      trimmed === 'invalid-captcha-token' ||
      trimmed === 'bot-token' ||
      trimmed === 'fail' ||
      trimmed.length === 0
    ) {
      appLogger.warn(
        { clientIp },
        '[DevFakeCaptchaAdapter] Rejected simulated invalid CAPTCHA token',
      );
      return false;
    }

    return true;
  }
}
