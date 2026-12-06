import { beforeEach, describe, expect, it, vi } from 'vitest';
import nodemailer from 'nodemailer';
import { SmtpEmailProvider } from '../providers/smtp-email.provider.js';

vi.mock('nodemailer', () => ({
  default: {
    createTransport: vi.fn(),
  },
}));

function makeMockConfig(values: Record<string, unknown>) {
  return {
    get: (key: string) => values[key],
  } as any;
}

describe('SmtpEmailProvider (Amazon SES / Nodemailer)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('dispatches email over SMTP with STARTTLS on port 587 and returns SENT', async () => {
    const sendMail = vi.fn().mockResolvedValue({
      messageId: '<ses-msg-123@ap-southeast-1.amazonses.com>',
      accepted: ['guardian@example.com'],
      rejected: [],
    });
    vi.mocked(nodemailer.createTransport).mockReturnValue({ sendMail } as any);

    const provider = new SmtpEmailProvider(
      makeMockConfig({
        smtpHost: 'email-smtp.ap-southeast-1.amazonaws.com',
        smtpPort: 587,
        smtpUser: 'AKIAEXAMPLEUSER',
        smtpPass: { unwrap: () => 'super-secret-ses-smtp-pass' },
        smtpFrom: 'Smart Campus <noreply@school.edu.bd>',
      }),
    );

    const res = await provider.sendEmail({
      recipient: 'guardian@example.com',
      subject: 'Fee Receipt',
      body: '<p>Payment confirmed</p>',
      isHtml: true,
      idempotencyKey: 'idem-email-1',
    });

    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'email-smtp.ap-southeast-1.amazonaws.com',
        port: 587,
        secure: false,
        requireTLS: true,
      }),
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'Smart Campus <noreply@school.edu.bd>',
        to: 'guardian@example.com',
        subject: 'Fee Receipt',
        html: '<p>Payment confirmed</p>',
      }),
    );
    expect(res.status).toBe('SENT');
    expect(res.providerMessageId).toBe('<ses-msg-123@ap-southeast-1.amazonses.com>');
  });

  it('returns FAILED cleanly when SMTP credentials are missing (negative test)', async () => {
    const provider = new SmtpEmailProvider(
      makeMockConfig({
        smtpHost: '',
        smtpPort: 587,
      }),
    );

    const res = await provider.sendEmail({
      recipient: 'guardian@example.com',
      subject: 'Test',
      body: 'Hello',
      idempotencyKey: 'idem-email-2',
    });

    expect(res.status).toBe('FAILED');
    expect(nodemailer.createTransport).not.toHaveBeenCalled();
  });

  it('returns FAILED cleanly when SMTP transporter rejects (negative test)', async () => {
    const sendMail = vi.fn().mockRejectedValue(new Error('535 Authentication Credentials Invalid'));
    vi.mocked(nodemailer.createTransport).mockReturnValue({ sendMail } as any);

    const provider = new SmtpEmailProvider(
      makeMockConfig({
        smtpHost: 'email-smtp.ap-southeast-1.amazonaws.com',
        smtpPort: 587,
        smtpUser: 'AKIAEXAMPLEUSER',
        smtpPass: { unwrap: () => 'wrong-pass' },
        smtpFrom: 'Smart Campus <noreply@school.edu.bd>',
      }),
    );

    const res = await provider.sendEmail({
      recipient: 'guardian@example.com',
      subject: 'Test',
      body: 'Hello',
      idempotencyKey: 'idem-email-3',
    });

    expect(res.status).toBe('FAILED');
  });
});
