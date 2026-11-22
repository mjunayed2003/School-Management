import { Inject, Injectable } from '@nestjs/common';
import { DunningStage, SubscriptionStatus } from '@prisma/client';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import { TenantSubscriptionsService } from './services/tenant-subscriptions.service.js';
import { UsageMeteringService } from './services/usage-metering.service.js';

export interface SubscriptionsPublicService {
  isTenantSuspended(tenantId: string): Promise<boolean>;
  isTenantRestricted(tenantId: string): Promise<boolean>;
  getTenantEntitlements(tenantId: string): Promise<string[]>;
  getTenantSubscription(tenantId: string): Promise<unknown>;
}

@Injectable()
export class SubscriptionsPublicServiceImpl implements SubscriptionsPublicService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(TenantSubscriptionsService)
    private readonly subscriptionsService: TenantSubscriptionsService,
    @Inject(UsageMeteringService)
    private readonly usageMeteringService: UsageMeteringService,
  ) {}

  /**
   * Evaluates if a tenant is suspended due to subscription lapse or dunning.
   */
  async isTenantSuspended(tenantId: string): Promise<boolean> {
    return this.tenantDb.runPlatform(
      { reason: 'Check if tenant is subscription suspended', actorId: 'system' },
      async (tx) => {
        const sub = await tx.tenantSubscription.findUnique({
          where: { tenantId },
          select: { status: true, dunningStage: true, superAdminOverride: true, overrideExpiresAt: true },
        });

        if (!sub) return false;

        // If active super-admin override exists, suspension is suppressed
        if (sub.superAdminOverride && sub.overrideExpiresAt && sub.overrideExpiresAt > new Date()) {
          return false;
        }

        return sub.status === SubscriptionStatus.SUSPENDED || sub.dunningStage === DunningStage.SUSPENDED;
      },
    );
  }

  /**
   * Evaluates if a tenant is in restricted (read-only) dunning stage.
   */
  async isTenantRestricted(tenantId: string): Promise<boolean> {
    return this.tenantDb.runPlatform(
      { reason: 'Check if tenant is subscription restricted', actorId: 'system' },
      async (tx) => {
        const sub = await tx.tenantSubscription.findUnique({
          where: { tenantId },
          select: { dunningStage: true, superAdminOverride: true, overrideExpiresAt: true },
        });

        if (!sub) return false;

        if (sub.superAdminOverride && sub.overrideExpiresAt && sub.overrideExpiresAt > new Date()) {
          return false;
        }

        return sub.dunningStage === DunningStage.RESTRICTED;
      },
    );
  }

  /**
   * Retrieves the list of entitled module keys based on the tenant's active plan version.
   */
  async getTenantEntitlements(tenantId: string): Promise<string[]> {
    return this.tenantDb.runPlatform(
      { reason: 'Fetch tenant subscription plan entitlements', actorId: 'system' },
      async (tx) => {
        const sub = await tx.tenantSubscription.findUnique({
          where: { tenantId },
          include: {
            planVersion: true,
          },
        });

        if (!sub || !sub.planVersion) {
          return [];
        }

        // Suspended tenants lose feature entitlements
        if (sub.status === SubscriptionStatus.SUSPENDED || sub.dunningStage === DunningStage.SUSPENDED) {
          return [];
        }

        const included = sub.planVersion.includedModules;
        if (Array.isArray(included)) {
          return included as string[];
        }

        return [];
      },
    );
  }

  /**
   * Retrieves tenant subscription details.
   */
  async getTenantSubscription(tenantId: string) {
    return this.subscriptionsService.getTenantSubscription(tenantId);
  }
}
