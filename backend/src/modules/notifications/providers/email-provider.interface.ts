export interface EmailSendOptions {
  recipient: string;
  subject: string;
  body: string;
  isHtml?: boolean;
  idempotencyKey: string;
}

export interface EmailSendResponse {
  providerMessageId: string;
  status: 'SENT' | 'FAILED';
  rawResponse?: unknown;
}

export interface EmailProvider {
  readonly providerName: string;
  sendEmail(options: EmailSendOptions): Promise<EmailSendResponse>;
}
