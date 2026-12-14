import { Inject, Injectable, Optional } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { ConfigService } from '../../core/config/config.service.js';
import { appLogger } from '../../core/logging/pino.logger.js';

export interface SendMailOptions {
  to: string;
  subject: string;
  template: 'invitation' | 'password-reset';
  data: Record<string, string>;
}

@Injectable()
export class FakeMailService {
  private transporter: Transporter | null = null;

  constructor(
    @Optional()
    @Inject(ConfigService)
    private readonly config?: ConfigService,
  ) {}

  private maskEmail(email: string): string {
    return email.replace(
      /^(.)(.*)(@.*)$/,
      (_, first: string, rest: string, domain: string) =>
        `${first}${'*'.repeat(Math.max(1, rest.length))}${domain}`,
    );
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private getTransporter(): Transporter {
    if (this.transporter) {
      return this.transporter;
    }

    const host = this.config?.get('smtpHost')?.trim();
    const port = this.config?.get('smtpPort') ?? 587;
    const user = this.config?.get('smtpUser')?.trim();
    const pass = this.config?.get('smtpPass')?.unwrap()?.trim();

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

  private buildEmailContent(options: SendMailOptions): { text: string; html: string } {
    const baseUrl = (
      process.env.APP_URL ||
      process.env.FRONTEND_URL ||
      'http://localhost:3000'
    ).replace(/\/+$/, '');

    if (options.template === 'password-reset') {
      const token = options.data.resetToken ?? '';
      const expiresAt = options.data.expiresAt ?? '';
      const resetUrl = `${baseUrl}/reset/${encodeURIComponent(token)}`;
      const safeUrl = this.escapeHtml(resetUrl);
      const safeToken = this.escapeHtml(token);
      const safeExpires = this.escapeHtml(expiresAt);

      const text = [
        'Reset your Smart Campus password',
        '',
        `Use the link below to reset your password:`,
        resetUrl,
        '',
        `Reset token: ${token}`,
        expiresAt ? `Expires at: ${expiresAt}` : '',
        '',
        'If you did not request a password reset, you can safely ignore this email.',
      ]
        .filter(Boolean)
        .join('\n');

      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
          <h2 style="color: #2E7D32;">Reset your Smart Campus password</h2>
          <p>We received a request to reset your password. Click the button below to continue:</p>
          <p style="margin: 24px 0;">
            <a href="${safeUrl}" style="background-color: #2E7D32; color: #ffffff; padding: 12px 20px; text-decoration: none; font-weight: 600; display: inline-block;">
              Reset Password
            </a>
          </p>
          <p style="font-size: 13px; color: #475569;">Or copy this link into your browser:<br />${safeUrl}</p>
          <p style="font-size: 13px; color: #475569;">Reset token: <code>${safeToken}</code></p>
          ${safeExpires ? `<p style="font-size: 12px; color: #64748b;">Expires at: ${safeExpires}</p>` : ''}
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
          <p style="font-size: 12px; color: #64748b;">If you did not request this, you can safely ignore this email.</p>
        </div>
      `.trim();

      return { text, html };
    }

    // invitation template
    const token = options.data.inviteToken ?? options.data.token ?? '';
    const inviteUrl = token ? `${baseUrl}/invite/${encodeURIComponent(token)}` : baseUrl;
    const safeUrl = this.escapeHtml(inviteUrl);
    const safeToken = this.escapeHtml(token);

    const text = [
      options.subject,
      '',
      `Accept your Smart Campus invitation using the link below:`,
      inviteUrl,
      token ? `Invitation token: ${token}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
        <h2 style="color: #2E7D32;">${this.escapeHtml(options.subject)}</h2>
        <p>You have been invited to Smart Campus. Click the button below to accept your invitation:</p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="background-color: #2E7D32; color: #ffffff; padding: 12px 20px; text-decoration: none; font-weight: 600; display: inline-block;">
            Accept Invitation
          </a>
        </p>
        <p style="font-size: 13px; color: #475569;">Or copy this link into your browser:<br />${safeUrl}</p>
        ${safeToken ? `<p style="font-size: 13px; color: #475569;">Token: <code>${safeToken}</code></p>` : ''}
      </div>
    `.trim();

    return { text, html };
  }

  /**
   * Sends real SMTP email when EMAIL_PROVIDER=smtp, otherwise logs in development.
   */
  async sendMail(options: SendMailOptions): Promise<void> {
    if (this.config?.get('emailProvider') === 'smtp') {
      const transporter = this.getTransporter();
      const from =
        this.config.get('smtpFrom')?.trim() ||
        this.config.get('smtpUser')?.trim() ||
        'Smart Campus <noreply@smartcampus.local>';
      const { text, html } = this.buildEmailContent(options);

      const info = await transporter.sendMail({
        from,
        to: options.to,
        subject: options.subject,
        text,
        html,
      });

      appLogger.info(
        {
          mail: {
            to: this.maskEmail(options.to),
            template: options.template,
            messageId: info.messageId,
          },
        },
        `[SMTP MAIL] Sent ${options.template} email to ${this.maskEmail(options.to)}`,
      );
      return;
    }

    appLogger.info(
      {
        mail: {
          to: this.maskEmail(options.to),
          subject: options.subject,
          template: options.template,
        },
      },
      `[DEV FAKE MAIL] Sent "${options.subject}" to ${this.maskEmail(options.to)}`,
    );

    if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
      console.log('----------------------------------------------------');
      console.log(`[FAKE MAIL DISPATCHER] To: ${this.maskEmail(options.to)}`);
      console.log(`Subject: ${options.subject}`);
      console.log(`Template: ${options.template}`);
      console.log('----------------------------------------------------');
    }
  }
}
