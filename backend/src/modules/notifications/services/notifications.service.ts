import crypto from 'node:crypto';
import {
  BadRequestException,
  Inject,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { ConfigService } from '../../../core/config/config.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { appLogger } from '../../../core/logging/pino.logger.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  DeliveryCallbackResult,
  NotificationResult,
  SendEmailRequest,
  SendSmsRequest,
  SendTemplatedSmsRequest,
} from '../notifications.types.js';
import type { SmsProvider } from '../providers/sms-provider.interface.js';
import { estimateSmsCost, type SmsCostEstimate } from '../utils/sms-segment.util.js';
import { NotificationAbuseService } from './notification-abuse.service.js';
import { NotificationQueueService } from './notification-queue.service.js';
import { NotificationTemplateService } from './notification-template.service.js';
import { SmsWalletService } from './sms-wallet.service.js';

@Injectable()
export class NotificationsService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption: FieldEncryptionService,
    @Inject(SmsWalletService)
    private readonly walletService: SmsWalletService,
    @Inject(NotificationTemplateService)
    private readonly templateService: NotificationTemplateService,
    @Inject(NotificationAbuseService)
    private readonly abuseService: NotificationAbuseService,
    @Inject(NotificationQueueService)
    private readonly queueService: NotificationQueueService,
    @Inject('SmsProvider')
    private readonly smsProvider: SmsProvider,
    @Optional()
    @Inject(ConfigService)
    private readonly config?: ConfigService,
  ) {}

  /**
   * Returns configured SMS per-segment rates from environment (SMS_MASKING_RATE_POISHA / SMS_NON_MASKING_RATE_POISHA).
   */
  getSmsRates(): { maskingPoisha: number; nonMaskingPoisha: number } {
    return {
      maskingPoisha: this.config?.get('smsMaskingRatePoisha') ?? 50,
      nonMaskingPoisha: this.config?.get('smsNonMaskingRatePoisha') ?? 25,
    };
  }

  /**
   * Estimates SMS segment count and total cost in poisha using configured .env rates.
   */
  estimateSmsCost(text: string, isMasking = true): SmsCostEstimate {
    return estimateSmsCost(text, isMasking, this.getSmsRates());
  }

  /**
   * Dispatches an outbound SMS.
   * Performs validation, opt-out check, rate limits, cost calculation, and queueing.
   */
  async sendSms(
    tenantId: string,
    request: SendSmsRequest,
    principal?: AuthenticatedPrincipal,
  ): Promise<NotificationResult> {
    const isMasking = request.isMasking ?? true;

    // 1. Validate & normalize recipient phone number
    const { normalizedRecipient, isOptedOut } = await this.abuseService.checkRecipientEligibility(
      tenantId,
      request.recipient,
      'SMS',
    );

    // 2. Enforce anti-abuse rate limits (recipient, tenant daily cap, OTP pumping)
    await this.abuseService.assertRateLimits(tenantId, normalizedRecipient, {
      ...(request.isOtp !== undefined ? { isOtp: request.isOtp } : {}),
      channel: 'SMS',
    });

    // 3. Segment and cost calculation (using configured .env SMS rates)
    const estimate = this.estimateSmsCost(request.message, isMasking);
    const costPoisha = estimate.totalCostPoisha;

    // 4. Generate idempotency key if not provided
    const idempotencyKey =
      request.idempotencyKey || `sms_${crypto.randomBytes(16).toString('hex')}`;

    // 5. Pre-check wallet balance (fails fast if balance is too low)
    if (!isOptedOut && costPoisha > 0) {
      const wallet = await this.walletService.getOrCreateWallet(tenantId);
      if (wallet.balancePoisha < costPoisha) {
        throw new BadRequestException(
          `Insufficient SMS wallet balance. Requires ${costPoisha} poisha, current balance is ${wallet.balancePoisha} poisha. Please top up your wallet.`,
        );
      }
    }

    const bidx = this.fieldEncryption.blindIndex(normalizedRecipient, 'phone');

    return this.tenantDb.run(tenantId, async (tx) => {
      // 6. Check if this idempotency key was already created
      const existing = await tx.notificationLog.findFirst({
        where: { tenantId, idempotencyKey },
      });
      if (existing) {
        return this.mapToResult(existing);
      }

      // 7. If recipient opted out, record CANCELLED log without charging wallet
      if (isOptedOut) {
        const cancelledLog = await tx.notificationLog.create({
          data: {
            tenantId,
            recipient: normalizedRecipient,
            recipientBidx: bidx,
            channel: 'SMS',
            status: 'CANCELLED',
            provider: this.smsProvider.providerName,
            segmentCount: estimate.segmentCount,
            encoding: estimate.encoding,
            cost: 0n,
            idempotencyKey,
            errorMessage: 'Recipient has opted out of SMS notifications',
            senderId: request.senderId ?? null,
            metadata: (request.metadata as Prisma.InputJsonValue) ?? {},
          },
        });
        return this.mapToResult(cancelledLog);
      }

      // 8. Create auditable NotificationLog record (QUEUED)
      const log = await tx.notificationLog.create({
        data: {
          tenantId,
          recipient: normalizedRecipient,
          recipientBidx: bidx,
          channel: 'SMS',
          status: 'QUEUED',
          provider: this.smsProvider.providerName,
          senderId: request.senderId ?? null,
          segmentCount: estimate.segmentCount,
          encoding: estimate.encoding,
          cost: BigInt(costPoisha),
          idempotencyKey,
          metadata: (request.metadata as Prisma.InputJsonValue) ?? {},
        },
      });

      // 9. Enqueue background worker dispatch
      await this.queueService.enqueueDispatch({
        notificationLogId: log.id,
        tenantId,
        channel: 'SMS',
        recipient: normalizedRecipient,
        message: request.message,
        isMasking,
        ...(request.senderId ? { senderId: request.senderId } : {}),
        costPoisha,
        segmentCount: estimate.segmentCount,
        idempotencyKey,
      });

      // 10. Audit record
      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          action: 'NOTIFICATION_SMS_QUEUED',
          entityType: 'NotificationLog',
          entityId: log.id,
          userId: principal.userId,
          actorRole: principal.role,
          newValues: {
            segmentCount: estimate.segmentCount,
            encoding: estimate.encoding,
            costPoisha,
            idempotencyKey,
          },
        });
      }

      return this.mapToResult(log);
    });
  }

  /**
   * Renders a versioned template with strict variable whitelisting and sends SMS.
   */
  async sendTemplatedSms(
    tenantId: string,
    request: SendTemplatedSmsRequest,
    principal?: AuthenticatedPrincipal,
  ): Promise<NotificationResult> {
    // 1. Fetch template
    const template = await this.templateService.getTemplate(
      tenantId,
      request.templateCode,
      request.language ?? 'bn',
    );

    // 2. Render template with strict whitelist validation
    const rendered = this.templateService.renderTemplate(template, request.variables);

    // 3. Delegate to sendSms
    return this.sendSms(
      tenantId,
      {
        recipient: request.recipient,
        message: rendered.body,
        ...(request.isMasking !== undefined ? { isMasking: request.isMasking } : {}),
        ...(request.senderId ? { senderId: request.senderId } : {}),
        ...(request.idempotencyKey ? { idempotencyKey: request.idempotencyKey } : {}),
        ...(request.isOtp !== undefined ? { isOtp: request.isOtp } : {}),
        metadata: {
          ...request.metadata,
          templateCode: template.code,
          templateVersion: template.version,
          language: template.language,
        },
      },
      principal,
    );
  }

  /**
   * Dispatches an outbound email notification.
   */
  async sendEmail(
    tenantId: string,
    request: SendEmailRequest,
    principal?: AuthenticatedPrincipal,
  ): Promise<NotificationResult> {
    const recipient = request.recipient.trim().toLowerCase();

    // Check opt-out
    const { isOptedOut } = await this.abuseService.checkRecipientEligibility(
      tenantId,
      recipient,
      'EMAIL',
    );

    const idempotencyKey =
      request.idempotencyKey || `email_${crypto.randomBytes(16).toString('hex')}`;

    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.notificationLog.findFirst({
        where: { tenantId, idempotencyKey },
      });
      if (existing) {
        return this.mapToResult(existing);
      }

      if (isOptedOut) {
        const cancelled = await tx.notificationLog.create({
          data: {
            tenantId,
            recipient,
            channel: 'EMAIL',
            status: 'CANCELLED',
            provider: 'EMAIL',
            cost: 0n,
            idempotencyKey,
            errorMessage: 'Recipient has opted out of email notifications',
            metadata: (request.metadata as Prisma.InputJsonValue) ?? {},
          },
        });
        return this.mapToResult(cancelled);
      }

      const log = await tx.notificationLog.create({
        data: {
          tenantId,
          recipient,
          channel: 'EMAIL',
          status: 'QUEUED',
          provider: 'EMAIL',
          senderId: request.subject,
          cost: 0n,
          idempotencyKey,
          metadata: (request.metadata as Prisma.InputJsonValue) ?? {},
        },
      });

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'NOTIFICATION_EMAIL_QUEUED',
          entityType: 'NotificationLog',
          entityId: log.id,
          newValues: { subject: request.subject },
        });
      }

      await this.queueService.enqueueDispatch({
        notificationLogId: log.id,
        tenantId,
        channel: 'EMAIL',
        recipient,
        message: request.body,
        isMasking: false,
        senderId: request.subject,
        costPoisha: 0,
        segmentCount: 1,
        idempotencyKey,
      });

      return this.mapToResult(log);
    });
  }

  /**
   * Handles incoming delivery status webhook from an SMS gateway.
   * Cryptographically validates HMAC signature before processing.
   */
  async handleDeliveryCallback(
    payload: unknown,
    signatureHeader?: string,
  ): Promise<{ success: boolean; messageId: string }> {
    // 1. Signature Verification
    const isValid = this.smsProvider.verifyDeliverySignature(payload, signatureHeader);
    if (!isValid) {
      throw new UnauthorizedException('Security violation: Invalid delivery callback signature');
    }

    // 2. Parse payload
    const report: DeliveryCallbackResult = this.smsProvider.parseDeliveryReport(payload);

    // 3. Find log entry across tenants by providerMessageId
    // Because callback arrives externally without tenant token, query with raw or find log
    // We locate the tenantId from the notification_log record
    const targetLog = await this.findLogByProviderMessageId(report.providerMessageId);
    if (!targetLog) {
      appLogger.warn(
        { providerMessageId: report.providerMessageId },
        '[NotificationsService] Callback received for unknown messageId',
      );
      return { success: false, messageId: report.providerMessageId };
    }

    const { tenantId, id: notificationLogId, cost } = targetLog;

    await this.tenantDb.run(tenantId, async (tx) => {
      // Update delivery status
      await tx.notificationLog.update({
        where: { tenantId_id: { tenantId, id: notificationLogId } },
        data: {
          status: report.status,
          deliveryReport: (report.rawPayload as Prisma.InputJsonValue) ?? {},
          ...(report.errorCode ? { errorMessage: `Gateway error: ${report.errorCode}` } : {}),
        },
      });

      // If permanently failed, refund the wallet
      if (report.status === 'FAILED' && cost > 0n) {
        await this.walletService.refundCredit(
          tenantId,
          Number(cost),
          {
            idempotencyKey: `callback_refund:${targetLog.idempotencyKey}`,
            referenceId: notificationLogId,
            reason: `Gateway delivery failure (${report.errorCode ?? 'FAILED'})`,
          },
          tx,
        );
      }
    });

    return { success: true, messageId: report.providerMessageId };
  }

  /**
   * Finds a notification log by providerMessageId across tenants.
   */
  private async findLogByProviderMessageId(
    providerMessageId: string,
  ): Promise<{ tenantId: string; id: string; cost: bigint; idempotencyKey: string } | null> {
    // In multi-tenant architecture, callback identifies message by unique providerMessageId.
    // We execute this using a tenant query or dedicated internal lookup.
    return (
      (
        this.tenantDb as unknown as {
          findUnscopedNotificationLog?: (id: string) => Promise<{
            tenantId: string;
            id: string;
            cost: bigint;
            idempotencyKey: string;
          } | null>;
        }
      ).findUnscopedNotificationLog?.(providerMessageId) ?? null
    );
  }

  /**
   * Lists recent notification delivery logs for a tenant with masked recipients.
   */
  async listDeliveryLogs(tenantId: string, limit = 50) {
    const safeLimit = Math.min(50, Math.max(1, limit));
    return this.tenantDb.run(tenantId, async (tx) => {
      const logs = await tx.notificationLog.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        take: safeLimit,
      });

      return logs.map((log) => ({
        id: log.id,
        channel: log.channel,
        recipientMasked: this.maskRecipient(log.recipient),
        status: log.status,
        segmentCount: log.segmentCount,
        encoding: log.encoding,
        costPoisha: Number(log.cost),
        provider: log.provider,
        errorMessage: log.errorMessage ?? null,
        createdAt: log.createdAt.toISOString(),
      }));
    });
  }

  private maskRecipient(recipient: string): string {
    if (recipient.includes('@')) {
      const [local, domain] = recipient.split('@');
      const prefix = (local ?? '').slice(0, 2);
      return `${prefix}***@${domain ?? ''}`;
    }
    const clean = recipient.trim();
    if (clean.length <= 6) return '***';
    return `${clean.slice(0, 3)}****${clean.slice(-4)}`;
  }

  /**
   * Maps Prisma NotificationLog to NotificationResult.
   */
  private mapToResult(log: {
    id: string;
    channel: string;
    recipient: string;
    status: string;
    segmentCount: number;
    cost: bigint;
    idempotencyKey: string;
    provider: string;
    providerMessageId?: string | null;
    errorMessage?: string | null;
    createdAt: Date;
  }): NotificationResult {
    return {
      id: log.id,
      channel: log.channel as 'SMS' | 'EMAIL',
      recipient: log.recipient,
      status: log.status as NotificationResult['status'],
      segmentCount: log.segmentCount,
      costPoisha: Number(log.cost),
      idempotencyKey: log.idempotencyKey,
      provider: log.provider,
      providerMessageId: log.providerMessageId ?? null,
      errorMessage: log.errorMessage ?? null,
      createdAt: log.createdAt.toISOString(),
    };
  }
}
