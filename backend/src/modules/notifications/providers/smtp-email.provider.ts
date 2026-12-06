import { Inject, Injectable } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { ConfigService } from '../../../core/config/config.service.js';
import { appLogger } from '../../../core/logging/pino.logger.js';
import type {
  EmailProvider,
  EmailSendOptions,
  EmailSendResponse,
} from './email-provider.interface.js';

@Injectable()
export class SmtpEmailProvider implements EmailProvider {
  readonly providerName = 'SMTP_SES_EMAIL';
  private transporter: Transporter | null = null;

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  private getTransporter(): Transporter {
    if (this.transporter) {
      return this.transporter;
    }

    const host = this.config.get('smtpHost')?.trim();
    const port = this.config.get('smtpPort') ?? 587;
    const user = this.config.get('smtpUser')?.trim();
    const pass = this.config.get('smtpPass')?.unwrap()?.trim();

    if (!host || !user || !pass) {
      throw new Error(
        'SMTP configuration incomplete: SMTP_HOST, SMTP_USER, and SMTP_PASS are required when EMAIL_PROVIDER=smtp',
      );
    }

    const isImplicitTls = port === 465;

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: isImplicitTls,
      ...(port === 587 ? { requireTLS: true } : {}),
      auth: {
        user,
        pass,
      },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });

    return this.transporter;
  }

  private maskEmail(email: string): string {
    return email.replace(
      /^(.)(.*)(@.*)$/,
      (_, first: string, rest: string, domain: string) =>
        `${first}${'*'.repeat(Math.max(1, rest.length))}${domain}`,
    );
  }

  async sendEmail(options: EmailSendOptions): Promise<EmailSendResponse> {
    const maskedRecipient = this.maskEmail(options.recipient);
    const fromAddress = this.config.get('smtpFrom') || 'Smart Campus <noreply@smartcampus.edu.bd>';

    try {
      const transporter = this.getTransporter();
      const info = await transporter.sendMail({
        from: fromAddress,
        to: options.recipient,
        subject: options.subject,
        ...(options.isHtml ? { html: options.body } : { text: options.body }),
        headers: {
          'X-Idempotency-Key': options.idempotencyKey,
        },
      });

      const providerMessageId = info.messageId || `smtp_${Date.now()}`;

      appLogger.info(
        {
          provider: this.providerName,
          recipient: maskedRecipient,
          messageId: providerMessageId,
          idempotencyKey: options.idempotencyKey,
        },
        '[SmtpEmailProvider] Email dispatched via SMTP',
      );

      return {
        providerMessageId,
        status: 'SENT',
        rawResponse: {
          messageId: providerMessageId,
          acceptedCount: Array.isArray(info.accepted) ? info.accepted.length : 0,
          rejectedCount: Array.isArray(info.rejected) ? info.rejected.length : 0,
        },
      };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'SMTP delivery failed';
      appLogger.error(
        {
          provider: this.providerName,
          recipient: maskedRecipient,
          idempotencyKey: options.idempotencyKey,
          error: errorMsg,
        },
        '[SmtpEmailProvider] Email dispatch failed',
      );

      return {
        providerMessageId: `smtp_failed_${Date.now()}`,
        status: 'FAILED',
        rawResponse: { error: errorMsg },
      };
    }
  }
}
