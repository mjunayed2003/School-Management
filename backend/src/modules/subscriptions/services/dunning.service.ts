import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DunningStage, SubscriptionStatus } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { SubscriptionEventBusService } from '../events/subscription-event-bus.service.js';
import { DUNNING_THRESHOLDS, SUBSCRIPTION_AUDIT_ACTIONS } from '../subscriptions.constants.js';
import { DunningStageChangedEvent } from '../events/subscription.events.js';
import type { DunningTransitionResult } from '../subscriptions.types.js';

@Injectable()
export class DunningService {
  private readonly logger = new Logger(DunningService.name);

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(SubscriptionEventBusService)
    private readonly eventBus: SubscriptionEventBusService,
  ) {}

  /**
   * Evaluates and updates the dunning stage for a single tenant subscription.
   * Supports an explicit asOfDate parameter for reliable time-travel fixture tests.
   */
  async evaluateTenantDunning(
    tenantId: string,
    asOfDate: Date = new Date(),
    actorId = 'system-dunning-worker',
  ): Promise<DunningTransitionResult> {
    return this.tenantDb.runPlatform(
      { reason: 'Evaluate tenant dunning lifecycle stage', actorId },
      async (tx) => {
        const subscription = await tx.tenantSubscription.findUnique({
          where: { tenantId },
          include: {
            invoices: {
              where: {
                dueAmountPoisha: { gt: 0 },
                dueDate: { lt: asOfDate },
              },
              orderBy: { dueDate: 'asc' },
            },
          },
        });

        if (!subscription) {
          throw new NotFoundException(`Tenant subscription for '${tenantId}' not found`);
        }

        const overdueInvoices = subscription.invoices;
        const previousStage = subscription.dunningStage;

        // 1. If no overdue invoices exist, ensure stage is restored to NONE
        if (overdueInvoices.length === 0) {
          if (previousStage !== DunningStage.NONE) {
            // Guard: Never restore a CANCELLED subscription to ACTIVE via dunning evaluation
            const restoredStatus =
              subscription.status === SubscriptionStatus.CANCELLED
                ? SubscriptionStatus.CANCELLED
                : SubscriptionStatus.ACTIVE;

            await tx.tenantSubscription.update({
              where: { id: subscription.id },
              data: {
                dunningStage: DunningStage.NONE,
                dunningUpdatedAt: asOfDate,
                status: restoredStatus,
              },
            });

            await this.auditService.record(tx, {
              tenantId,
              userId: actorId,
              action: SUBSCRIPTION_AUDIT_ACTIONS.DUNNING_STAGE_CHANGED,
              entityType: 'tenant_subscriptions',
              entityId: subscription.id,
              newValues: {
                oldStage: previousStage,
                newStage: DunningStage.NONE,
                status: restoredStatus,
                reason: 'All overdue balances cleared',
              },
            });

            await this.eventBus.emit(
              new DunningStageChangedEvent(
                subscription.id,
                tenantId,
                previousStage,
                DunningStage.NONE,
                0,
              ),
            );

            return {
              tenantId,
              previousStage,
              newStage: DunningStage.NONE,
              daysOverdue: 0,
              outstandingBalancePoisha: 0,
              actionTaken:
                restoredStatus === SubscriptionStatus.CANCELLED ? 'NO_CHANGE' : 'RESTORED_ACTIVE',
              noticeSent: true,
            };
          }

          return {
            tenantId,
            previousStage,
            newStage: DunningStage.NONE,
            daysOverdue: 0,
            outstandingBalancePoisha: 0,
            actionTaken: 'NO_CHANGE',
            noticeSent: false,
          };
        }

        // 2. Compute overdue days from oldest overdue invoice
        const oldestInvoice = overdueInvoices[0];
        if (!oldestInvoice) {
          return {
            tenantId,
            previousStage,
            newStage: DunningStage.NONE,
            daysOverdue: 0,
            outstandingBalancePoisha: 0,
            actionTaken: 'NO_CHANGE',
            noticeSent: false,
          };
        }
        const daysOverdue = Math.max(
          0,
          Math.floor(
            (asOfDate.getTime() - oldestInvoice.dueDate.getTime()) / (1000 * 60 * 60 * 24),
          ),
        );

        const totalOutstandingPoisha = overdueInvoices.reduce(
          (sum, inv) => sum + inv.dueAmountPoisha,
          0,
        );

        // 3. Super Admin Override check
        const isOverrideActive =
          subscription.superAdminOverride &&
          subscription.overrideExpiresAt &&
          subscription.overrideExpiresAt > asOfDate;

        // 4. Determine target stage
        let targetStage: DunningStage = DunningStage.NONE;
        let actionTaken: DunningTransitionResult['actionTaken'] = 'NO_CHANGE';

        if (daysOverdue >= DUNNING_THRESHOLDS.SUSPENDED_DAYS) {
          if (isOverrideActive) {
            // Override suppresses suspension to WARNING
            targetStage = DunningStage.WARNING;
            actionTaken = 'WARNING_NOTICE_SENT';
          } else {
            targetStage = DunningStage.SUSPENDED;
            actionTaken = 'TENANT_SUSPENDED';
          }
        } else if (daysOverdue >= DUNNING_THRESHOLDS.RESTRICTED_DAYS) {
          if (isOverrideActive) {
            targetStage = DunningStage.WARNING;
            actionTaken = 'WARNING_NOTICE_SENT';
          } else {
            targetStage = DunningStage.RESTRICTED;
            actionTaken = 'READ_ONLY_MODE_ACTIVATED';
          }
        } else if (daysOverdue >= DUNNING_THRESHOLDS.WARNING_DAYS) {
          targetStage = DunningStage.WARNING;
          actionTaken = 'WARNING_NOTICE_SENT';
        }

        // 5. Apply stage transition if changed
        if (targetStage !== previousStage) {
          let targetStatus: SubscriptionStatus = subscription.status;
          if (targetStage === DunningStage.SUSPENDED) {
            targetStatus = SubscriptionStatus.SUSPENDED;
          } else if (
            targetStage === DunningStage.RESTRICTED ||
            targetStage === DunningStage.WARNING
          ) {
            targetStatus = SubscriptionStatus.PAST_DUE;
          }

          await tx.tenantSubscription.update({
            where: { id: subscription.id },
            data: {
              dunningStage: targetStage,
              dunningUpdatedAt: asOfDate,
              status: targetStatus,
            },
          });

          await this.auditService.record(tx, {
            tenantId,
            userId: actorId,
            action: SUBSCRIPTION_AUDIT_ACTIONS.DUNNING_STAGE_CHANGED,
            entityType: 'tenant_subscriptions',
            entityId: subscription.id,
            newValues: {
              oldStage: previousStage,
              newStage: targetStage,
              daysOverdue,
              totalOutstandingPoisha,
              overrideActive: isOverrideActive,
            },
          });

          await this.eventBus.emit(
            new DunningStageChangedEvent(
              subscription.id,
              tenantId,
              previousStage,
              targetStage,
              daysOverdue,
            ),
          );

          return {
            tenantId,
            previousStage,
            newStage: targetStage,
            daysOverdue,
            outstandingBalancePoisha: totalOutstandingPoisha,
            actionTaken,
            noticeSent: true,
          };
        }

        return {
          tenantId,
          previousStage,
          newStage: targetStage,
          daysOverdue,
          outstandingBalancePoisha: totalOutstandingPoisha,
          actionTaken: 'NO_CHANGE',
          noticeSent: false,
        };
      },
    );
  }

  /**
   * Super Admin overrides dunning and grants an extension period.
   * Audited with justification reason.
   */
  async applySuperAdminOverride(
    tenantId: string,
    reason: string,
    extensionDays: number,
    superAdminId: string,
  ) {
    if (extensionDays <= 0 || extensionDays > 90) {
      throw new BadRequestException('Extension days must be between 1 and 90');
    }

    return this.tenantDb.runPlatform(
      { reason: 'Apply Super Admin dunning override extension', actorId: superAdminId },
      async (tx) => {
        const subscription = await tx.tenantSubscription.findUnique({
          where: { tenantId },
        });

        if (!subscription) {
          throw new NotFoundException(`Tenant subscription for '${tenantId}' not found`);
        }

        const overrideExpiresAt = new Date();
        overrideExpiresAt.setUTCDate(overrideExpiresAt.getUTCDate() + extensionDays);

        const updated = await tx.tenantSubscription.update({
          where: { id: subscription.id },
          data: {
            superAdminOverride: true,
            overrideReason: reason,
            overrideExpiresAt,
            // If tenant was suspended, temporarily restore to PAST_DUE / WARNING
            status:
              subscription.status === SubscriptionStatus.SUSPENDED
                ? SubscriptionStatus.PAST_DUE
                : subscription.status,
            dunningStage:
              subscription.dunningStage === DunningStage.SUSPENDED
                ? DunningStage.WARNING
                : subscription.dunningStage,
            dunningUpdatedAt: new Date(),
          },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: superAdminId,
          action: SUBSCRIPTION_AUDIT_ACTIONS.DUNNING_OVERRIDE,
          entityType: 'tenant_subscriptions',
          entityId: subscription.id,
          newValues: {
            reason,
            extensionDays,
            overrideExpiresAt: overrideExpiresAt.toISOString(),
          },
        });

        return updated;
      },
    );
  }

  /**
   * Runs the dunning evaluation cycle across all active / past due / suspended subscriptions.
   */
  async runDunningCycle(
    asOfDate: Date = new Date(),
    actorId = 'system-dunning-cycle',
  ): Promise<DunningTransitionResult[]> {
    const tenants = await this.tenantDb.runPlatform(
      { reason: 'Fetch tenants for dunning cycle', actorId },
      async (tx) => {
        return tx.tenantSubscription.findMany({
          where: {
            status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE, SubscriptionStatus.SUSPENDED] },
          },
          select: { tenantId: true },
        });
      },
    );

    const results: DunningTransitionResult[] = [];
    for (const t of tenants) {
      try {
        const res = await this.evaluateTenantDunning(t.tenantId, asOfDate, actorId);
        results.push(res);
      } catch (err: unknown) {
        this.logger.error(
          `Failed evaluating dunning for tenant ${t.tenantId}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    return results;
  }
}
