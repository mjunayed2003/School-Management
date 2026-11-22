import { Inject, Injectable } from '@nestjs/common';
import { DunningStage, SubscriptionStatus } from '@prisma/client';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import { TenantSubscriptionsService } from './services/tenant-subscriptions.service.js';
import { UsageMeteringService } from './services/usage-metering.service.js';

export interface PublicSubscriptionPlan {
  tier: string;
  code: string;
  name: string;
  nameBn: string;
  description: string | null;
  perStudentMonthlyPoisha: number;
  minimumMonthlyFeePoisha: number;
  annualDiscountBasisPoints: number;
  oneTimeSetupFeePoisha: number;
  trialPeriodDays: number;
  includedModules: string[];
  notes: {
    sms: string;
    hardware: string;
  };
}

export interface SubscriptionsPublicService {
  isTenantSuspended(tenantId: string): Promise<boolean>;
  isTenantRestricted(tenantId: string): Promise<boolean>;
  getTenantEntitlements(tenantId: string): Promise<string[]>;
  getTenantSubscription(tenantId: string): Promise<unknown>;
  getActivePlans(): Promise<PublicSubscriptionPlan[]>;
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
          select: {
            status: true,
            dunningStage: true,
            superAdminOverride: true,
            overrideExpiresAt: true,
          },
        });

        if (!sub) return false;

        // If active super-admin override exists, suspension is suppressed
        if (sub.superAdminOverride && sub.overrideExpiresAt && sub.overrideExpiresAt > new Date()) {
          return false;
        }

        return (
          sub.status === SubscriptionStatus.SUSPENDED || sub.dunningStage === DunningStage.SUSPENDED
        );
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
        if (
          sub.status === SubscriptionStatus.SUSPENDED ||
          sub.dunningStage === DunningStage.SUSPENDED
        ) {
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

  /**
   * Retrieves active subscription plans and pricing for public consumption.
   * Single source of truth from the database subscription_plans & versions.
   */
  async getActivePlans(): Promise<PublicSubscriptionPlan[]> {
    return this.tenantDb.runPlatform(
      { reason: 'Fetch active subscription plans for public display', actorId: 'system' },
      async (tx) => {
        const plans = await tx.subscriptionPlan.findMany({
          where: { isActive: true },
          include: {
            versions: {
              where: { isGrandfathered: false },
              orderBy: { version: 'desc' },
              take: 1,
            },
          },
          orderBy: { tier: 'asc' },
        });

        return plans.map((plan) => {
          const latestVersion = plan.versions[0];
          const includedModules = Array.isArray(latestVersion?.includedModules)
            ? (latestVersion.includedModules as string[])
            : [];

          return {
            tier: plan.tier,
            code: plan.tier,
            name: plan.name,
            nameBn: plan.nameBn,
            description: plan.description,
            perStudentMonthlyPoisha: latestVersion?.perStudentMonthlyPoisha ?? 0,
            minimumMonthlyFeePoisha: latestVersion?.minimumMonthlyFeePoisha ?? 0,
            annualDiscountBasisPoints: latestVersion?.annualDiscountBasisPoints ?? 1500,
            oneTimeSetupFeePoisha: latestVersion?.oneTimeSetupFeePoisha ?? 0,
            trialPeriodDays: latestVersion?.trialPeriodDays ?? 14,
            includedModules,
            notes: {
              sms: 'SMS usage is billed separately based on actual segment dispatches from tenant SMS wallet.',
              hardware: 'Biometric / RFID hardware devices and cards are purchased separately.',
            },
          };
        });
      },
    );
  }
}
