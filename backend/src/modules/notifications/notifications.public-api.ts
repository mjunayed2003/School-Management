import { Inject, Injectable, Optional } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import type {
  NotificationResult,
  SendEmailRequest,
  SendSmsRequest,
  SendTemplatedSmsRequest,
  WalletSummary,
} from './notifications.types.js';
import type { EmailProvider } from './providers/email-provider.interface.js';
import { NotificationsService } from './services/notifications.service.js';
import { SmsWalletService } from './services/sms-wallet.service.js';
import type { SmsCostEstimate } from './utils/sms-segment.util.js';

export interface PlatformAlertRequest {
  recipient?: string;
  subject: string;
  message: string;
  channel?: 'EMAIL' | 'SMS';
}

export interface NotificationsPublicService {
  sendSms(
    tenantId: string,
    request: SendSmsRequest,
    principal?: AuthenticatedPrincipal,
  ): Promise<NotificationResult>;

  sendTemplatedSms(
    tenantId: string,
    request: SendTemplatedSmsRequest,
    principal?: AuthenticatedPrincipal,
  ): Promise<NotificationResult>;

  sendEmail(
    tenantId: string,
    request: SendEmailRequest,
    principal?: AuthenticatedPrincipal,
  ): Promise<NotificationResult>;

  getWalletSummary(tenantId: string): Promise<WalletSummary>;

  estimateSmsCost(text: string, isMasking?: boolean): SmsCostEstimate;

  sendPlatformAlert(request: PlatformAlertRequest): Promise<void>;
}

@Injectable()
export class NotificationsPublicServiceImpl implements NotificationsPublicService {
  constructor(
    @Inject(NotificationsService)
    private readonly notificationsService: NotificationsService,
    @Inject(SmsWalletService)
    private readonly walletService: SmsWalletService,
    @Optional()
    @Inject('EmailProvider')
    private readonly emailProvider?: EmailProvider,
  ) {}

  async sendSms(
    tenantId: string,
    request: SendSmsRequest,
    principal?: AuthenticatedPrincipal,
  ): Promise<NotificationResult> {
    return this.notificationsService.sendSms(tenantId, request, principal);
  }

  async sendTemplatedSms(
    tenantId: string,
    request: SendTemplatedSmsRequest,
    principal?: AuthenticatedPrincipal,
  ): Promise<NotificationResult> {
    return this.notificationsService.sendTemplatedSms(tenantId, request, principal);
  }

  async sendEmail(
    tenantId: string,
    request: SendEmailRequest,
    principal?: AuthenticatedPrincipal,
  ): Promise<NotificationResult> {
    return this.notificationsService.sendEmail(tenantId, request, principal);
  }

  async getWalletSummary(tenantId: string): Promise<WalletSummary> {
    return this.walletService.getOrCreateWallet(tenantId);
  }

  estimateSmsCost(text: string, isMasking = true): SmsCostEstimate {
    return this.notificationsService.estimateSmsCost(text, isMasking);
  }

  async sendPlatformAlert(request: PlatformAlertRequest): Promise<void> {
    if (this.emailProvider) {
      await this.emailProvider.sendEmail({
        recipient: request.recipient || 'support@smartcampus.internal',
        subject: request.subject,
        body: request.message,
        idempotencyKey: `platform_alert_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      });
    }
  }
}
