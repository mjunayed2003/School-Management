import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { SUBSCRIPTION_AUDIT_ACTIONS } from '../subscriptions.constants.js';

export interface MeterTenantUsageParams {
  tenantId: string;
  billingPeriodStart: Date;
  billingPeriodEnd: Date;
  hardwareUnitsCount?: number;
}

export interface MeterUsageResult {
  id: string;
  tenantId: string;
  billingPeriodStart: Date;
  billingPeriodEnd: Date;
  studentCountSnapshot: number;
  peakStudentCount: number;
  smsCount: number;
  hardwareUnitsCount: number;
  meteredAt: Date;
}

@Injectable()
export class UsageMeteringService {
  private readonly logger = new Logger(UsageMeteringService.name);

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Meters the active usage for a tenant for a specified billing period.
   * Documented Rule:
   * - Active student count: Snapshot of enrolled students with status 'ACTIVE' at billing period evaluation.
   * - Peak student count: Highest recorded active count in this period (or current active count if higher).
   * - SMS count: Total count of SMS debits from the SMS wallet ledger within the period.
   * - Hardware units: Provisioned hardware terminal count (attendance devices, turnstiles).
   *
   * Idempotent per tenant + period start + period end.
   */
  async meterTenantUsage(
    params: MeterTenantUsageParams,
    actorId = 'system-billing-worker',
  ): Promise<MeterUsageResult> {
    const { tenantId, billingPeriodStart, billingPeriodEnd, hardwareUnitsCount = 0 } = params;

    return this.tenantDb.runPlatform(
      { reason: 'Meter tenant subscription usage', actorId },
      async (tx) => {
        // 1. Snapshot active students within the tenant
        const activeStudentCount = await tx.student.count({
          where: {
            tenantId,
            status: 'ACTIVE',
          },
        });

        // 2. Count SMS debits from wallet ledger
        const smsDebits = await tx.smsWalletLedger.count({
          where: {
            tenantId,
            type: 'DEBIT',
            createdAt: {
              gte: billingPeriodStart,
              lte: billingPeriodEnd,
            },
          },
        });

        // 3. Check for existing usage record in this period to maintain peak
        const existingRecord = await tx.subscriptionUsageRecord.findUnique({
          where: {
            tenantId_billingPeriodStart_billingPeriodEnd: {
              tenantId,
              billingPeriodStart,
              billingPeriodEnd,
            },
          },
        });

        const peakStudentCount = existingRecord
          ? Math.max(existingRecord.peakStudentCount, activeStudentCount)
          : activeStudentCount;

        // 4. Upsert usage record
        const record = await tx.subscriptionUsageRecord.upsert({
          where: {
            tenantId_billingPeriodStart_billingPeriodEnd: {
              tenantId,
              billingPeriodStart,
              billingPeriodEnd,
            },
          },
          create: {
            tenantId,
            billingPeriodStart,
            billingPeriodEnd,
            studentCountSnapshot: activeStudentCount,
            peakStudentCount,
            smsCount: smsDebits,
            hardwareUnitsCount,
            meteredAt: new Date(),
          },
          update: {
            studentCountSnapshot: activeStudentCount,
            peakStudentCount,
            smsCount: smsDebits,
            hardwareUnitsCount,
            meteredAt: new Date(),
          },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: actorId,
          action: SUBSCRIPTION_AUDIT_ACTIONS.USAGE_METERED,
          entityType: 'subscription_usage_records',
          entityId: record.id,
          newValues: {
            activeStudentCount,
            peakStudentCount,
            smsDebits,
            billingPeriodStart: billingPeriodStart.toISOString(),
            billingPeriodEnd: billingPeriodEnd.toISOString(),
          },
        });

        return record;
      },
    );
  }

  /**
   * Retrieves usage record for a tenant's billing period.
   */
  async getUsageRecord(
    tenantId: string,
    billingPeriodStart: Date,
    billingPeriodEnd: Date,
  ): Promise<MeterUsageResult | null> {
    return this.tenantDb.runPlatform(
      { reason: 'Fetch tenant subscription usage record', actorId: 'system' },
      async (tx) => {
        return tx.subscriptionUsageRecord.findUnique({
          where: {
            tenantId_billingPeriodStart_billingPeriodEnd: {
              tenantId,
              billingPeriodStart,
              billingPeriodEnd,
            },
          },
        });
      },
    );
  }
}
