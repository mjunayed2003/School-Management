import crypto from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  DunningStage,
  PlatformInvoiceStatus,
  PlatformLedgerEntryType,
  PlatformPaymentApprovalStatus,
  PlatformPaymentMethod,
  PlatformPaymentStatus,
  RefundApprovalStatus,
  SubscriptionStatus,
} from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { SubscriptionEventBusService } from '../events/subscription-event-bus.service.js';
import { BillingLedgerService } from './billing-ledger.service.js';
import { SUBSCRIPTION_AUDIT_ACTIONS } from '../subscriptions.constants.js';
import {
  PlatformPaymentReceivedEvent,
  PlatformRefundProcessedEvent,
} from '../events/subscription.events.js';
import type {
  PaymentWebhookDto,
  SubmitManualPaymentDto,
} from '../dto/payment.dto.js';
import type { CreateRefundRequestDto } from '../dto/refund.dto.js';

@Injectable()
export class PlatformPaymentsService {
  private readonly logger = new Logger(PlatformPaymentsService.name);
  private readonly webhookSecret = process.env.PLATFORM_BILLING_WEBHOOK_SECRET || 'dev_billing_webhook_secret_32_bytes_min_length!';

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(SubscriptionEventBusService)
    private readonly eventBus: SubscriptionEventBusService,
    @Inject(BillingLedgerService)
    private readonly billingLedgerService: BillingLedgerService,
  ) {}

  /**
   * Verifies an inbound webhook HMAC signature and checks timestamp anti-replay.
   */
  verifyWebhookSignature(payload: PaymentWebhookDto): boolean {
    const { timestamp, signature, invoiceId, amountPoisha, idempotencyKey } = payload;

    // 1. Anti-replay protection: 5 minutes tolerance (300 seconds)
    const currentEpochSec = Math.floor(Date.now() / 1000);
    if (Math.abs(currentEpochSec - timestamp) > 300) {
      throw new BadRequestException('Webhook timestamp outside acceptable tolerance window');
    }

    // 2. Compute HMAC SHA-256
    const message = `${invoiceId}:${amountPoisha}:${idempotencyKey}:${timestamp}`;
    const expectedSignature = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(message)
      .digest('hex');

    const providedBuffer = Buffer.from(signature || '', 'utf8');
    const expectedBuffer = Buffer.from(expectedSignature, 'utf8');

    if (
      providedBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(providedBuffer, expectedBuffer)
    ) {
      throw new BadRequestException('Invalid webhook signature verification failed');
    }

    return true;
  }

  /**
   * Submits a manual payment (e.g. bKash merchant counter, Bank deposit slip) for an invoice.
   * Marked as PENDING_APPROVAL until reviewed by super admin.
   */
  async submitManualPayment(
    tenantId: string,
    dto: SubmitManualPaymentDto,
    submittedById: string,
  ) {
    if (dto.amountPoisha <= 0) {
      throw new BadRequestException('Payment amount must be greater than zero');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const invoice = await tx.platformInvoice.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: dto.invoiceId,
          },
        },
      });

      if (!invoice) {
        throw new NotFoundException(`Invoice '${dto.invoiceId}' not found for tenant`);
      }

      if (invoice.status === PlatformInvoiceStatus.PAID) {
        throw new BadRequestException('Invoice is already paid in full');
      }

      if (dto.amountPoisha > invoice.dueAmountPoisha) {
        throw new BadRequestException(
          `Payment amount (${dto.amountPoisha} poisha) exceeds invoice due amount (${invoice.dueAmountPoisha} poisha)`,
        );
      }

      const idempotencyKey = `manual_${dto.invoiceId}_${dto.transactionReference}`;

      // Check existing manual payment
      const existing = await tx.platformPayment.findUnique({
        where: { idempotencyKey },
      });

      if (existing) {
        return existing;
      }

      const payment = await tx.platformPayment.create({
        data: {
          tenantId,
          invoiceId: dto.invoiceId,
          paymentMethod: dto.paymentMethod,
          amountPoisha: dto.amountPoisha,
          transactionReference: dto.transactionReference,
          idempotencyKey,
          status: PlatformPaymentStatus.PENDING,
          approvalStatus: PlatformPaymentApprovalStatus.PENDING_APPROVAL,
          submittedById,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: submittedById,
        action: SUBSCRIPTION_AUDIT_ACTIONS.PAYMENT_INITIATED,
        entityType: 'platform_payments',
        entityId: payment.id,
        newValues: {
          invoiceId: dto.invoiceId,
          amountPoisha: dto.amountPoisha,
          method: dto.paymentMethod,
          ref: dto.transactionReference,
        },
      });

      return payment;
    });
  }

  /**
   * Super Admin approves a pending manual payment.
   * Credits the invoice, writes immutable billing ledger, restores tenant access if suspended.
   */
  async approveManualPayment(paymentId: string, superAdminId: string, notes?: string) {
    return this.tenantDb.runPlatform(
      { reason: 'Super Admin approve manual platform payment', actorId: superAdminId },
      async (tx) => {
        const payment = await tx.platformPayment.findUnique({
          where: { id: paymentId },
          include: { invoice: true },
        });

        if (!payment) {
          throw new NotFoundException(`Platform payment '${paymentId}' not found`);
        }

        if (payment.approvalStatus === PlatformPaymentApprovalStatus.APPROVED) {
          return payment; // Already approved
        }

        if (payment.approvalStatus === PlatformPaymentApprovalStatus.REJECTED) {
          throw new BadRequestException('Cannot approve a previously rejected payment');
        }

        // Apply payment
        return this.applyCompletedPayment(
          tx,
          payment.id,
          payment.tenantId,
          payment.invoiceId,
          payment.amountPoisha,
          payment.transactionReference,
          superAdminId,
          PlatformPaymentApprovalStatus.APPROVED,
        );
      },
    );
  }

  /**
   * Super Admin rejects a manual payment.
   */
  async rejectManualPayment(paymentId: string, superAdminId: string, reason: string) {
    return this.tenantDb.runPlatform(
      { reason: 'Super Admin reject manual platform payment', actorId: superAdminId },
      async (tx) => {
        const payment = await tx.platformPayment.findUnique({
          where: { id: paymentId },
        });

        if (!payment) {
          throw new NotFoundException(`Platform payment '${paymentId}' not found`);
        }

        if (payment.approvalStatus === PlatformPaymentApprovalStatus.APPROVED) {
          throw new BadRequestException('Cannot reject an already approved payment');
        }

        const updated = await tx.platformPayment.update({
          where: { id: paymentId },
          data: {
            approvalStatus: PlatformPaymentApprovalStatus.REJECTED,
            status: PlatformPaymentStatus.FAILED,
            approvedById: superAdminId,
            approvedAt: new Date(),
            rejectionReason: reason,
          },
        });

        await this.auditService.record(tx, {
          tenantId: payment.tenantId,
          userId: superAdminId,
          action: SUBSCRIPTION_AUDIT_ACTIONS.PAYMENT_REJECTED,
          entityType: 'platform_payments',
          entityId: payment.id,
          newValues: { reason },
        });

        return updated;
      },
    );
  }

  /**
   * Process incoming verified webhook from payment gateway sandbox / provider.
   */
  async handleWebhookPayment(payload: PaymentWebhookDto) {
    // 1. Signature & anti-replay verification
    this.verifyWebhookSignature(payload);

    return this.tenantDb.runPlatform(
      { reason: 'Process payment gateway webhook', actorId: 'gateway-webhook' },
      async (tx) => {
        // Idempotency check
        const existing = await tx.platformPayment.findUnique({
          where: { idempotencyKey: payload.idempotencyKey },
        });

        if (existing && existing.status === PlatformPaymentStatus.COMPLETED) {
          return existing; // Already processed idempotently
        }

        const invoice = await tx.platformInvoice.findUnique({
          where: { id: payload.invoiceId },
        });

        if (!invoice) {
          throw new NotFoundException(`Invoice '${payload.invoiceId}' not found for webhook`);
        }

        // Check amount mismatch
        if (payload.amountPoisha <= 0 || payload.amountPoisha > invoice.dueAmountPoisha) {
          throw new BadRequestException(
            `Webhook payment amount (${payload.amountPoisha}) does not match valid invoice balance (${invoice.dueAmountPoisha})`,
          );
        }

        let payment = existing;
        if (!payment) {
          payment = await tx.platformPayment.create({
            data: {
              tenantId: invoice.tenantId,
              invoiceId: invoice.id,
              paymentMethod: payload.paymentMethod,
              amountPoisha: payload.amountPoisha,
              transactionReference: `GW_${payload.gatewayTransactionId}`,
              gatewayTransactionId: payload.gatewayTransactionId,
              idempotencyKey: payload.idempotencyKey,
              status: PlatformPaymentStatus.PENDING,
              approvalStatus: PlatformPaymentApprovalStatus.AUTO_APPROVED,
            },
          });
        }

        return this.applyCompletedPayment(
          tx,
          payment.id,
          invoice.tenantId,
          invoice.id,
          payload.amountPoisha,
          payment.transactionReference,
          'gateway-system',
          PlatformPaymentApprovalStatus.AUTO_APPROVED,
        );
      },
    );
  }

  /**
   * Process payment via Sandbox Gateway (instant completion for dev/testing).
   */
  async payWithSandboxGateway(
    tenantId: string,
    invoiceId: string,
    amountPoisha: number,
    actorId: string,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const invoice = await tx.platformInvoice.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: invoiceId,
          },
        },
      });

      if (!invoice) {
        throw new NotFoundException(`Invoice '${invoiceId}' not found`);
      }

      if (invoice.status === PlatformInvoiceStatus.PAID) {
        throw new BadRequestException('Invoice is already paid in full');
      }

      if (amountPoisha > invoice.dueAmountPoisha) {
        throw new BadRequestException(
          `Payment amount (${amountPoisha}) exceeds invoice due amount (${invoice.dueAmountPoisha})`,
        );
      }

      const randomSuffix = crypto.randomBytes(4).toString('hex');
      const idempotencyKey = `sandbox_${invoiceId}_${Date.now()}_${randomSuffix}`;
      const transactionRef = `SBX_${Date.now()}_${randomSuffix}`;

      const payment = await tx.platformPayment.create({
        data: {
          tenantId,
          invoiceId,
          paymentMethod: PlatformPaymentMethod.ONLINE_CARD,
          amountPoisha,
          transactionReference: transactionRef,
          gatewayTransactionId: transactionRef,
          idempotencyKey,
          status: PlatformPaymentStatus.PENDING,
          approvalStatus: PlatformPaymentApprovalStatus.AUTO_APPROVED,
          submittedById: actorId,
        },
      });

      return this.applyCompletedPayment(
        tx,
        payment.id,
        tenantId,
        invoiceId,
        amountPoisha,
        transactionRef,
        actorId,
        PlatformPaymentApprovalStatus.AUTO_APPROVED,
      );
    });
  }

  /**
   * Internal helper: records ledger credit, marks invoice paid, and restores tenant access.
   */
  private async applyCompletedPayment(
    tx: Prisma.TransactionClient,
    paymentId: string,
    tenantId: string,
    invoiceId: string,
    amountPoisha: number,
    transactionReference: string,
    actorId: string,
    approvalStatus: PlatformPaymentApprovalStatus,
  ) {
    // 1. Fetch invoice and verify remaining due amount
    const invoice = await tx.platformInvoice.findUniqueOrThrow({
      where: { id: invoiceId },
    });

    if (amountPoisha > invoice.dueAmountPoisha) {
      throw new BadRequestException(
        `Payment amount (${amountPoisha} poisha) exceeds invoice due amount (${invoice.dueAmountPoisha} poisha)`,
      );
    }

    // 2. Mark payment COMPLETED
    const updatedPayment = await tx.platformPayment.update({
      where: { id: paymentId },
      data: {
        status: PlatformPaymentStatus.COMPLETED,
        approvalStatus,
        approvedById: actorId,
        approvedAt: new Date(),
      },
    });

    const newPaidAmountPoisha = invoice.paidAmountPoisha + amountPoisha;
    const newDueAmountPoisha = Math.max(0, invoice.totalNetAmountPoisha - newPaidAmountPoisha);
    const newStatus =
      newDueAmountPoisha === 0
        ? PlatformInvoiceStatus.PAID
        : PlatformInvoiceStatus.ISSUED;

    await tx.platformInvoice.update({
      where: { id: invoiceId },
      data: {
        paidAmountPoisha: newPaidAmountPoisha,
        dueAmountPoisha: newDueAmountPoisha,
        status: newStatus,
        updatedAt: new Date(),
      },
    });

    // 3. Append to immutable billing ledger (Credit entry)
    await this.billingLedgerService.recordEntry(tx, {
      tenantId,
      invoiceId,
      paymentId,
      entryType: PlatformLedgerEntryType.PAYMENT_RECEIVED,
      creditPoisha: amountPoisha,
      debitPoisha: 0,
      reason: `Platform payment completed: ref ${transactionReference}`,
      makerUserId: actorId,
    });

    // 4. Check outstanding overdue balance for tenant. If zero overdue, auto-restore access!
    const overdueInvoices = await tx.platformInvoice.count({
      where: {
        tenantId,
        dueAmountPoisha: { gt: 0 },
        dueDate: { lt: new Date() },
      },
    });

    if (overdueInvoices === 0) {
      await tx.tenantSubscription.updateMany({
        where: {
          tenantId,
          status: { in: [SubscriptionStatus.PAST_DUE, SubscriptionStatus.SUSPENDED] },
        },
        data: {
          status: SubscriptionStatus.ACTIVE,
          dunningStage: DunningStage.NONE,
          dunningUpdatedAt: new Date(),
        },
      });
    }

    // 5. Audit log
    await this.auditService.record(tx, {
      tenantId,
      userId: actorId,
      action: SUBSCRIPTION_AUDIT_ACTIONS.PAYMENT_APPROVED,
      entityType: 'platform_payments',
      entityId: paymentId,
      newValues: {
        amountPoisha,
        invoiceId,
        ref: transactionReference,
      },
    });

    // 6. Domain event
    await this.eventBus.emit(
      new PlatformPaymentReceivedEvent(
        paymentId,
        invoiceId,
        tenantId,
        amountPoisha,
        transactionReference,
      ),
    );

    return updatedPayment;
  }

  /**
   * Maker submits a refund request for an invoice / payment.
   */
  async createRefundRequest(
    tenantId: string,
    dto: CreateRefundRequestDto,
    makerUserId: string,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const invoice = await tx.platformInvoice.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: dto.invoiceId,
          },
        },
      });

      if (!invoice) {
        throw new NotFoundException(`Invoice '${dto.invoiceId}' not found`);
      }

      if (dto.amountPoisha <= 0) {
        throw new BadRequestException('Refund amount must be greater than zero');
      }

      if (dto.amountPoisha > invoice.paidAmountPoisha) {
        throw new BadRequestException(
          `Refund amount (${dto.amountPoisha} poisha) cannot exceed paid amount (${invoice.paidAmountPoisha} poisha)`,
        );
      }

      const request = await tx.platformRefundRequest.create({
        data: {
          tenantId,
          invoiceId: dto.invoiceId,
          paymentId: dto.paymentId ?? null,
          amountPoisha: dto.amountPoisha,
          reason: dto.reason,
          status: RefundApprovalStatus.PENDING_CHECKER,
          makerUserId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: makerUserId,
        action: SUBSCRIPTION_AUDIT_ACTIONS.REFUND_REQUESTED,
        entityType: 'platform_refund_requests',
        entityId: request.id,
        newValues: {
          invoiceId: dto.invoiceId,
          amountPoisha: dto.amountPoisha,
          reason: dto.reason,
        },
      });

      return request;
    });
  }

  /**
   * Checker approves a refund request (Strict Maker-Checker Enforcement).
   */
  async approveRefund(refundId: string, checkerUserId: string, notes?: string) {
    return this.tenantDb.runPlatform(
      { reason: 'Checker review & approve platform refund', actorId: checkerUserId },
      async (tx) => {
        const refund = await tx.platformRefundRequest.findUnique({
          where: { id: refundId },
        });

        if (!refund) {
          throw new NotFoundException(`Refund request '${refundId}' not found`);
        }

        if (refund.status !== RefundApprovalStatus.PENDING_CHECKER) {
          throw new BadRequestException(`Refund request is already in status '${refund.status}'`);
        }

        // STRICT MAKER-CHECKER ENFORCEMENT
        if (refund.makerUserId === checkerUserId) {
          throw new BadRequestException(
            'Maker-Checker Violation: The user who created the refund request cannot approve it',
          );
        }

        // Update refund request status
        const approvedRefund = await tx.platformRefundRequest.update({
          where: { id: refundId },
          data: {
            status: RefundApprovalStatus.APPROVED,
            checkerUserId,
            reviewedAt: new Date(),
          },
        });

        // Update invoice paid & due amounts (reverse portion of paid amount)
        const invoice = await tx.platformInvoice.findUniqueOrThrow({
          where: { id: refund.invoiceId },
        });
        const newPaidAmount = Math.max(0, invoice.paidAmountPoisha - refund.amountPoisha);
        const newDueAmount = Math.max(0, invoice.totalNetAmountPoisha - newPaidAmount);
        const newStatus =
          newDueAmount === 0 ? PlatformInvoiceStatus.PAID : PlatformInvoiceStatus.ISSUED;

        await tx.platformInvoice.update({
          where: { id: refund.invoiceId },
          data: {
            paidAmountPoisha: newPaidAmount,
            dueAmountPoisha: newDueAmount,
            status: newStatus,
          },
        });

        // Write reversing debit entry in immutable ledger
        await this.billingLedgerService.recordEntry(tx, {
          tenantId: refund.tenantId,
          invoiceId: refund.invoiceId,
          paymentId: refund.paymentId ?? undefined,
          entryType: PlatformLedgerEntryType.REFUND_ISSUED,
          debitPoisha: refund.amountPoisha,
          creditPoisha: 0,
          reason: `Refund approved: ${refund.reason}`,
          makerUserId: refund.makerUserId,
          checkerUserId,
        });

        await this.auditService.record(tx, {
          tenantId: refund.tenantId,
          userId: checkerUserId,
          action: SUBSCRIPTION_AUDIT_ACTIONS.REFUND_APPROVED,
          entityType: 'platform_refund_requests',
          entityId: refundId,
          newValues: {
            amountPoisha: refund.amountPoisha,
            invoiceId: refund.invoiceId,
            makerUserId: refund.makerUserId,
          },
        });

        await this.eventBus.emit(
          new PlatformRefundProcessedEvent(
            refund.id,
            refund.invoiceId,
            refund.tenantId,
            refund.amountPoisha,
            refund.reason,
          ),
        );

        return approvedRefund;
      },
    );
  }

  /**
   * Checker rejects a refund request.
   */
  async rejectRefund(refundId: string, checkerUserId: string, rejectionReason: string) {
    return this.tenantDb.runPlatform(
      { reason: 'Checker review & reject platform refund', actorId: checkerUserId },
      async (tx) => {
        const refund = await tx.platformRefundRequest.findUnique({
          where: { id: refundId },
        });

        if (!refund) {
          throw new NotFoundException(`Refund request '${refundId}' not found`);
        }

        if (refund.status !== RefundApprovalStatus.PENDING_CHECKER) {
          throw new BadRequestException(`Refund request is already in status '${refund.status}'`);
        }

        if (refund.makerUserId === checkerUserId) {
          throw new BadRequestException(
            'Maker-Checker Violation: The user who created the refund request cannot reject it as checker',
          );
        }

        const rejected = await tx.platformRefundRequest.update({
          where: { id: refundId },
          data: {
            status: RefundApprovalStatus.REJECTED,
            checkerUserId,
            reviewedAt: new Date(),
            rejectionReason,
          },
        });

        await this.auditService.record(tx, {
          tenantId: refund.tenantId,
          userId: checkerUserId,
          action: SUBSCRIPTION_AUDIT_ACTIONS.REFUND_REJECTED,
          entityType: 'platform_refund_requests',
          entityId: refundId,
          newValues: { rejectionReason },
        });

        return rejected;
      },
    );
  }
}
