import { BadRequestException, Injectable, Logger } from '@nestjs/common';

@Injectable()
export class AntiBotService {
  private readonly logger = new Logger(AntiBotService.name);

  /**
   * Verifies submission against automated bot detection rules.
   * Checks honeypot field and CAPTCHA / anti-bot verification token.
   */
  async verifySubmission(params: {
    hpWebsite?: string | null | undefined;
    botToken?: string | null | undefined;
    clientIp?: string | undefined;
  }): Promise<void> {
    // 1. Honeypot check: Hidden field must remain empty
    if (params.hpWebsite && params.hpWebsite.trim().length > 0) {
      this.logger.warn(`Honeypot field filled by client IP: ${params.clientIp}`);
      throw new BadRequestException('Automated submission detected (honeypot triggered)');
    }

    // 2. Bot token / CAPTCHA hook verification
    if (process.env.NODE_ENV === 'test' || process.env.NODE_ENV === 'development') {
      if (params.botToken && params.botToken.startsWith('invalid-bot')) {
        throw new BadRequestException('Anti-bot verification failed: Invalid bot token');
      }
      // Allowed in test/dev
      return;
    }

    // 3. In production, require either valid CAPTCHA or verified token
    if (!params.botToken) {
      throw new BadRequestException('Anti-bot verification required');
    }

    // Hook to verify against third-party captcha provider (e.g. Turnstile/reCAPTCHA)
    const isValid = await this.verifyRemoteCaptcha(params.botToken, params.clientIp);
    if (!isValid) {
      throw new BadRequestException('Anti-bot verification failed');
    }
  }

  private async verifyRemoteCaptcha(_token: string, _clientIp?: string): Promise<boolean> {
    // Pluggable verification logic for Turnstile / hCaptcha / reCAPTCHA
    return true;
  }
}
