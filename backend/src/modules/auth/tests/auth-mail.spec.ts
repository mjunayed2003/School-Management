import { describe, it, expect, vi, beforeEach } from 'vitest';
import nodemailer, { type Transporter } from 'nodemailer';
import { AuthMailService } from '../auth-mail.service.js';
import type { ConfigService } from '../../../core/config/config.service.js';

vi.mock('nodemailer', () => ({
  default: {
    createTransport: vi.fn(),
  },
}));

describe('Auth Mail Dispatch (AuthMailService)', () => {
  const sendMailMock = vi.fn().mockResolvedValue({ messageId: '<msg-123@zoho.com>' });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(nodemailer.createTransport).mockReturnValue({
      sendMail: sendMailMock,
    } as unknown as Transporter);
  });

  it('sends real SMTP email with implicit TLS on port 465 when EMAIL_PROVIDER=smtp', async () => {
    const configMap: Record<string, unknown> = {
      emailProvider: 'smtp',
      smtpHost: 'smtp.zoho.com',
      smtpPort: 465,
      smtpUser: 'info@softdhara.com',
      smtpPass: { unwrap: () => 'dummy-16-char-app-pass' },
      smtpFrom: 'Smart Campus <info@softdhara.com>',
    };
    const mockConfig = {
      get: (key: string) => configMap[key],
    } as unknown as ConfigService;

    const service = new AuthMailService(mockConfig);
    await service.sendMail({
      to: 'student@example.com',
      subject: 'Reset your Smart Campus password',
      template: 'password-reset',
      data: {
        resetToken: 'reset-token-abc',
        expiresAt: '2026-12-13T23:00:00.000Z',
      },
    });

    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.zoho.com',
        port: 465,
        secure: true,
        auth: {
          user: 'info@softdhara.com',
          pass: 'dummy-16-char-app-pass',
        },
      }),
    );

    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'Smart Campus <info@softdhara.com>',
        to: 'student@example.com',
        subject: 'Reset your Smart Campus password',
        text: expect.stringContaining('reset-token-abc'),
        html: expect.stringContaining('/reset/reset-token-abc'),
      }),
    );
  });

  it('throws when EMAIL_PROVIDER=smtp but SMTP credentials are missing', async () => {
    const configMap: Record<string, unknown> = {
      emailProvider: 'smtp',
      smtpHost: 'smtp.zoho.com',
      smtpPort: 465,
    };
    const mockConfig = {
      get: (key: string) => configMap[key],
    } as unknown as ConfigService;

    const service = new AuthMailService(mockConfig);
    await expect(
      service.sendMail({
        to: 'student@example.com',
        subject: 'Reset your Smart Campus password',
        template: 'password-reset',
        data: { resetToken: 'tok' },
      }),
    ).rejects.toThrow(/SMTP configuration incomplete/);
  });

  it('does not send real SMTP traffic when EMAIL_PROVIDER=fake', async () => {
    const configMap: Record<string, unknown> = {
      emailProvider: 'fake',
    };
    const mockConfig = {
      get: (key: string) => configMap[key],
    } as unknown as ConfigService;

    const service = new AuthMailService(mockConfig);
    await service.sendMail({
      to: 'student@example.com',
      subject: 'Reset your Smart Campus password',
      template: 'password-reset',
      data: { resetToken: 'tok' },
    });

    expect(nodemailer.createTransport).not.toHaveBeenCalled();
    expect(sendMailMock).not.toHaveBeenCalled();
  });

  it('renders 6-digit OTP email for password-reset-otp and subdomain links for set-password & invitation', async () => {
    const configMap: Record<string, unknown> = {
      emailProvider: 'smtp',
      smtpHost: 'smtp.zoho.com',
      smtpPort: 465,
      smtpUser: 'info@softdhara.com',
      smtpPass: { unwrap: () => 'dummy-16-char-app-pass' },
      smtpFrom: 'Smart Campus <info@softdhara.com>',
    };
    const mockConfig = {
      get: (key: string) => configMap[key],
    } as unknown as ConfigService;

    const service = new AuthMailService(mockConfig);

    await service.sendMail({
      to: 'teacher@example.com',
      subject: 'Moynamoti School — Password Reset OTP',
      template: 'password-reset-otp',
      data: { otp: '482913', institutionName: 'Moynamoti School' },
    });
    expect(sendMailMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        text: expect.stringContaining('482913'),
        html: expect.stringContaining('482913'),
      }),
    );

    await service.sendMail({
      to: 'principal@example.com',
      subject: 'Moynamoti School — Set Your Account Password',
      template: 'set-password',
      data: {
        resetToken: 'setup-tok-999',
        baseUrl: 'https://moynamoti.softdhara.com',
        institutionName: 'Moynamoti School',
      },
    });
    expect(sendMailMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        html: expect.stringContaining('https://moynamoti.softdhara.com/reset/setup-tok-999'),
      }),
    );

    await service.sendMail({
      to: 'staff@example.com',
      subject: 'Moynamoti School — Set Your Password & Activate Account',
      template: 'invitation',
      data: {
        invitationToken: 'inv-tok-777',
        baseUrl: 'https://moynamoti.softdhara.com',
      },
    });
    expect(sendMailMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        html: expect.stringContaining('https://moynamoti.softdhara.com/invite/inv-tok-777'),
      }),
    );
  });
});
