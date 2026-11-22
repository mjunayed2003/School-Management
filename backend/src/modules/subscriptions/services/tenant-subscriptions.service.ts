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
  PlatformInvoiceLineType,
  PlatformInvoiceStatus,
  PlatformLedgerEntryType,
  SubscriptionBillingCycle,
  SubscriptionStatus,
} from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { SubscriptionEventBusService } from '../events/subscription-event-bus.service.js';
import { BillingLedgerService } from './billing-ledger.service.js';
import { InvoiceGeneratorService } from './invoice-generator.service.js';
import { INVOICE_CONSTANTS, SUBSCRIPTION_AUDIT_ACTIONS } from '../subscriptions.constants.js';
import { SubscriptionStatusChangedEvent } from '../events/subscription.events.js';
import type { ProrationCalculation } from '../subscriptions.types.js';
import type {
  CreateTenantSubscriptionDto,
  ScheduleDowngradeDto,
  UpgradeSubscriptionDto,
} from '../dto/subscription.dto.js';

export interface ProrationInput {
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  asOfDate: Date;
  oldMonthlyPoisha: number;
  newMonthlyPoisha: number;
}

/**
 * Pure integer arithmetic for mid-cycle subscription upgrade proration.
 * Calculates credit for unused portion of old plan and charges prorated amount for new plan.
 * Strictly avoids floats.
 */
export function calculateProration(input: ProrationInput): ProrationCalculation {
  const totalDaysInCycle = Math.max(
    1,
    Math.round(
      (input.currentPeriodEnd.getTime() - input.currentPeriodStart.getTime()) /
        (1000 * 60 * 60 * 24),
    ),
  );

  const remainingDays = Math.max(
    0,
    Math.min(
      totalDaysInCycle,
      Math.round(
        (input.currentPeriodEnd.getTime() - input.asOfDate.getTime()) / (1000 * 60 * 60 * 24),
      ),
    ),
  );

  const oldMonthlyPoisha = Math.max(0, Math.floor(input.oldMonthlyPoisha));
  const newMonthlyPoisha = Math.max(0, Math.floor(input.newMonthlyPoisha));

  const unusedOldCreditPoisha = Math.round((oldMonthlyPoisha * remainingDays) / totalDaysInCycle);
  const proratedNewChargePoisha = Math.round((newMonthlyPoisha * remainingDays) / totalDaysInCycle);
  const netProratedChargePoisha = Math.max(0, proratedNewChargePoisha - unusedOldCreditPoisha);

  return {
    totalDaysInCycle,
    remainingDays,
    oldMonthlyPoisha,
    newMonthlyPoisha,
    unusedOldCreditPoisha,
    proratedNewChargePoisha,
    netProratedChargePoisha,
  };
}

@Injectable()
export class TenantSubscriptionsService {
  private readonly logger = new Logger(TenantSubscriptionsService.name);

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(SubscriptionEventBusService)
    private readonly eventBus: SubscriptionEventBusService,
    @Inject(BillingLedgerService)
    private readonly billingLedgerService: BillingLedgerService,
    @Inject(InvoiceGeneratorService)
    private readonly invoiceGenerator: InvoiceGeneratorService,
  ) {}

  /**
   * Initializes a tenant subscription (e.g. at tenant onboarding / signup).
   */
  async createSubscription(dto: CreateTenantSubscriptionDto, actorId: string) {
    return this.tenantDb.runPlatform(
      { reason: 'Create tenant subscription', actorId },
      async (tx) => {
        const existing = await tx.tenantSubscription.findUnique({
          where: { tenantId: dto.tenantId },
        });

        if (existing) {
          throw new ConflictException(`Tenant '${dto.tenantId}' already has an active subscription`);
        }

        const planVersion = await tx.subscriptionPlanVersion.findUnique({
          where: { id: dto.planVersionId },
          include: { plan: true },
        });

        if (!planVersion) {
          throw new NotFoundException(`Plan version '${dto.planVersionId}' not found`);
        }

        if (planVersion.isGrandfathered) {
          throw new BadRequestException('Cannot subscribe to a grandfathered plan version');
        }

        if (planVersion.effectiveTo && planVersion.effectiveTo < new Date()) {
          throw new BadRequestException('Cannot subscribe to an expired plan version');
        }

        const startDate = dto.startDate ? new Date(dto.startDate) : new Date();
        const currentPeriodStart = new Date(startDate);
        const currentPeriodEnd = new Date(startDate);

        if (dto.billingCycle === SubscriptionBillingCycle.ANNUAL) {
          currentPeriodEnd.setUTCFullYear(currentPeriodEnd.getUTCFullYear() + 1);
        } else {
          currentPeriodEnd.setUTCMonth(currentPeriodEnd.getUTCMonth() + 1);
        }

        let trialEndsAt: Date | null = null;
        let initialStatus: SubscriptionStatus = SubscriptionStatus.ACTIVE;

        if (dto.isTrial) {
          initialStatus = SubscriptionStatus.TRIAL;
          trialEndsAt = new Date(startDate);
          trialEndsAt.setUTCDate(trialEndsAt.getUTCDate() + planVersion.trialPeriodDays);
        }

        const subscription = await tx.tenantSubscription.create({
          data: {
            tenantId: dto.tenantId,
            planVersionId: dto.planVersionId,
            status: initialStatus,
            billingCycle: dto.billingCycle,
            startDate,
            currentPeriodStart,
            currentPeriodEnd,
            trialEndsAt,
            dunningStage: DunningStage.NONE,
          },
          include: {
            planVersion: {
              include: { plan: true },
            },
          },
        });

        await this.auditService.record(tx, {
          tenantId: dto.tenantId,
          userId: actorId,
          action: SUBSCRIPTION_AUDIT_ACTIONS.SUBSCRIPTION_CREATED,
          entityType: 'tenant_subscriptions',
          entityId: subscription.id,
          newValues: {
            planTier: planVersion.plan.tier,
            version: planVersion.version,
            isTrial: dto.isTrial,
            billingCycle: dto.billingCycle,
          },
        });

        return subscription;
      },
    );
  }

  /**
   * Upgrades a tenant's subscription immediately with proration.
   */
  async upgradeSubscription(
    tenantId: string,
    dto: UpgradeSubscriptionDto,
    actorId: string,
    asOfDate = new Date(),
  ) {
    return this.tenantDb.runPlatform(
      { reason: 'Immediate tenant subscription upgrade with proration', actorId },
      async (tx) => {
        const subscription = await tx.tenantSubscription.findUnique({
          where: { tenantId },
          include: {
            planVersion: { include: { plan: true } },
          },
        });

        if (!subscription) {
          throw new NotFoundException(`Subscription not found for tenant '${tenantId}'`);
        }

        const targetPlanVersion = await tx.subscriptionPlanVersion.findUnique({
          where: { id: dto.targetPlanVersionId },
          include: { plan: true },
        });

        if (!targetPlanVersion) {
          throw new NotFoundException(`Target plan version '${dto.targetPlanVersionId}' not found`);
        }

        if (targetPlanVersion.isGrandfathered) {
          throw new BadRequestException('Cannot upgrade to a grandfathered plan version');
        }

        if (targetPlanVersion.effectiveTo && targetPlanVersion.effectiveTo < asOfDate) {
          throw new BadRequestException('Cannot upgrade to an expired plan version');
        }

        if (targetPlanVersion.id === subscription.planVersionId) {
          throw new BadRequestException('Target plan version is identical to current plan version');
        }

        // Verify target plan is an UPGRADE (higher monthly base fee or higher per-student fee)
        const isHigherRate =
          targetPlanVersion.minimumMonthlyFeePoisha > subscription.planVersion.minimumMonthlyFeePoisha ||
          targetPlanVersion.perStudentMonthlyPoisha > subscription.planVersion.perStudentMonthlyPoisha;

        if (!isHigherRate) {
          throw new BadRequestException(
            'Cannot upgrade to a plan version with equal or lower fees; downgrades must be scheduled for cycle end via scheduleDowngrade',
          );
        }

        // Calculate proration
        const proration = calculateProration({
          currentPeriodStart: subscription.currentPeriodStart,
          currentPeriodEnd: subscription.currentPeriodEnd,
          asOfDate,
          oldMonthlyPoisha: subscription.planVersion.minimumMonthlyFeePoisha,
          newMonthlyPoisha: targetPlanVersion.minimumMonthlyFeePoisha,
        });

        // Update subscription to new plan version immediately
        const updated = await tx.tenantSubscription.update({
          where: { id: subscription.id },
          data: {
            planVersionId: targetPlanVersion.id,
            scheduledPlanVersionId: null, // Clear any pending scheduled downgrade
            updatedAt: new Date(),
          },
          include: {
            planVersion: { include: { plan: true } },
          },
        });

        // If there is a net prorated charge, generate immediate proration invoice
        let prorationInvoice = null;
        if (proration.netProratedChargePoisha > 0) {
          const invoiceNumber = await this.invoiceGenerator.generateSequentialInvoiceNumber(
            tx,
            asOfDate,
          );
          const dueDate = new Date(asOfDate);
          dueDate.setUTCDate(dueDate.getUTCDate() + INVOICE_CONSTANTS.PAYMENT_DUE_DAYS);

          prorationInvoice = await tx.platformInvoice.create({
            data: {
              tenantId,
              subscriptionId: subscription.id,
              invoiceNumber,
              billingPeriodStart: asOfDate,
              billingPeriodEnd: subscription.currentPeriodEnd,
              issueDate: asOfDate,
              dueDate,
              status: PlatformInvoiceStatus.ISSUED,
              currency: INVOICE_CONSTANTS.DEFAULT_CURRENCY,
              subtotalPoisha: proration.netProratedChargePoisha,
              discountPoisha: 0,
              setupFeePoisha: 0,
              taxPoisha: 0,
              totalNetAmountPoisha: proration.netProratedChargePoisha,
              paidAmountPoisha: 0,
              dueAmountPoisha: proration.netProratedChargePoisha,
              pdfStoragePath: `/invoices/platform/${tenantId}/${invoiceNumber}.pdf`,
              lines: {
                create: [
                  {
                    description: `Prorated Upgrade to ${targetPlanVersion.plan.name} (${proration.remainingDays} days remaining)`,
                    descriptionBn: `${targetPlanVersion.plan.nameBn} প্ল্যানে আপগ্রেড (${proration.remainingDays} দিন অবশিষ্ট)`,
                    lineType: PlatformInvoiceLineType.STUDENT_METERED,
                    quantity: 1,
                    unitPricePoisha: proration.netProratedChargePoisha,
                    totalAmountPoisha: proration.netProratedChargePoisha,
                    metadata: proration as unknown as Prisma.InputJsonValue,
                  },
                ],
              },
            },
          });

          // Record immutable ledger entry for proration invoice
          await this.billingLedgerService.recordEntry(tx, {
            tenantId,
            invoiceId: prorationInvoice.id,
            entryType: PlatformLedgerEntryType.INVOICE_ISSUED,
            debitPoisha: proration.netProratedChargePoisha,
            creditPoisha: 0,
            reason: `Prorated upgrade invoice: ${prorationInvoice.invoiceNumber}`,
            makerUserId: actorId,
          });
        }

        await this.auditService.record(tx, {
          tenantId,
          userId: actorId,
          action: SUBSCRIPTION_AUDIT_ACTIONS.SUBSCRIPTION_UPGRADED,
          entityType: 'tenant_subscriptions',
          entityId: subscription.id,
          newValues: {
            fromVersionId: subscription.planVersionId,
            toVersionId: targetPlanVersion.id,
            proration,
            prorationInvoiceId: prorationInvoice?.id ?? null,
          },
        });

        await this.eventBus.emit(
          new SubscriptionStatusChangedEvent(
            subscription.id,
            tenantId,
            subscription.status,
            subscription.status,
          ),
        );

        return {
          subscription: updated,
          proration,
          prorationInvoice,
        };
      },
    );
  }

  /**
   * Schedules a downgrade to take effect at the end of the current billing cycle.
   */
  async scheduleDowngrade(tenantId: string, dto: ScheduleDowngradeDto, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const subscription = await tx.tenantSubscription.findUnique({
        where: { tenantId },
      });

      if (!subscription) {
        throw new NotFoundException(`Subscription not found for tenant '${tenantId}'`);
      }

      const targetVersion = await tx.subscriptionPlanVersion.findUnique({
        where: { id: dto.targetPlanVersionId },
        include: { plan: true },
      });

      if (!targetVersion) {
        throw new NotFoundException(`Target plan version '${dto.targetPlanVersionId}' not found`);
      }

      if (targetVersion.isGrandfathered) {
        throw new BadRequestException('Cannot schedule downgrade to a grandfathered plan version');
      }

      if (targetVersion.effectiveTo && targetVersion.effectiveTo < new Date()) {
        throw new BadRequestException('Cannot schedule downgrade to an expired plan version');
      }

      const updated = await tx.tenantSubscription.update({
        where: { id: subscription.id },
        data: {
          scheduledPlanVersionId: dto.targetPlanVersionId,
          updatedAt: new Date(),
        },
        include: {
          planVersion: { include: { plan: true } },
          scheduledPlanVersion: { include: { plan: true } },
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: SUBSCRIPTION_AUDIT_ACTIONS.SUBSCRIPTION_DOWNGRADED_SCHEDULED,
        entityType: 'tenant_subscriptions',
        entityId: subscription.id,
        newValues: {
          scheduledVersionId: dto.targetPlanVersionId,
          effectiveDate: subscription.currentPeriodEnd.toISOString(),
        },
      });

      return updated;
    });
  }

  /**
   * Retrieves subscription details for a tenant.
   */
  async getTenantSubscription(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const subscription = await tx.tenantSubscription.findUnique({
        where: { tenantId },
        include: {
          planVersion: { include: { plan: true } },
          scheduledPlanVersion: { include: { plan: true } },
        },
      });

      if (!subscription) {
        throw new NotFoundException(`No subscription found for tenant '${tenantId}'`);
      }

      return subscription;
    });
  }

  /**
   * Lists all tenant subscriptions (for platform super admin).
   */
  async listAllTenantSubscriptions(limit = 50) {
    return this.tenantDb.runPlatform(
      { reason: 'List all tenant subscriptions', actorId: 'system' },
      async (tx) => {
        return tx.tenantSubscription.findMany({
          include: {
            tenant: { select: { id: true, name: true, slug: true, type: true } },
            planVersion: { include: { plan: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: limit,
        });
      },
    );
  }
}
