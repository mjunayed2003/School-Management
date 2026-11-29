import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TenantDbService } from '../database/tenant-db.service.js';
import { appLogger } from '../logging/pino.logger.js';
import { type AppFeature, PLAN_FEATURE_ENTITLEMENTS } from './feature-flags.types.js';

interface CacheEntry {
  isEnabled: boolean;
  expiresAt: number;
}

@Injectable()
export class FeatureFlagsService {
  private readonly cache = new Map<string, CacheEntry>();
  private readonly CACHE_TTL_MS = 60_000; // 1 minute TTL

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Evaluates if a given feature is enabled for a tenant.
   * Priority:
   * 1. Cached evaluation if not expired.
   * 2. Per-tenant explicit override in the `feature_flags` database table.
   * 3. Plan-tier default bundle derived from the tenant's active subscription plan.
   */
  async isFeatureEnabled(tenantId: string, featureKey: string): Promise<boolean> {
    const cacheKey = `${tenantId}:${featureKey}`;
    const cached = this.cache.get(cacheKey);
    const now = Date.now();

    if (cached && cached.expiresAt > now) {
      return cached.isEnabled;
    }

    try {
      const isEnabled = await this.tenantDb.runWithTenant(tenantId, async (tx) => {
        // 1. Check for explicit per-tenant override
        const override = await tx.featureFlag.findUnique({
          where: {
            tenantId_featureKey: {
              tenantId,
              featureKey,
            },
          },
          select: {
            isEnabled: true,
          },
        });

        if (override !== null) {
          return override.isEnabled;
        }

        // 2. Fall back to tenant subscription plan entitlement
        const tenant = await tx.tenant.findUnique({
          where: { id: tenantId },
          select: {
            plan: true,
            status: true,
            subscription: {
              select: {
                status: true,
                dunningStage: true,
                superAdminOverride: true,
                overrideExpiresAt: true,
                planVersion: {
                  select: {
                    includedModules: true,
                  },
                },
              },
            },
          },
        });

        if (!tenant || (tenant.status !== 'ACTIVE' && tenant.status !== 'ONBOARDING')) {
          return false;
        }

        // Check subscription status & plan version entitlements
        if (tenant.subscription) {
          const sub = tenant.subscription;
          const isOverride =
            sub.superAdminOverride && sub.overrideExpiresAt && sub.overrideExpiresAt > new Date();

          if (!isOverride && (sub.status === 'SUSPENDED' || sub.dunningStage === 'SUSPENDED')) {
            return false;
          }

          if (sub.planVersion?.includedModules && Array.isArray(sub.planVersion.includedModules)) {
            const included = sub.planVersion.includedModules as string[];
            if (included.includes(featureKey)) {
              return true;
            }
          }
        }

        const planFeatures = PLAN_FEATURE_ENTITLEMENTS[tenant.plan] ?? [];
        return planFeatures.includes(featureKey as AppFeature);
      });

      this.cache.set(cacheKey, { isEnabled, expiresAt: now + this.CACHE_TTL_MS });
      return isEnabled;
    } catch (error) {
      appLogger.error(
        { err: error instanceof Error ? error.message : String(error), tenantId, featureKey },
        'Failed to evaluate feature flag from database; falling back to deny-by-default',
      );
      // Deny by default on unexpected error
      return false;
    }
  }

  /**
   * Sets or updates an explicit server-side feature flag override for a tenant.
   */
  async setFeatureOverride(
    tenantId: string,
    featureKey: string,
    isEnabled: boolean,
    quotaLimits: Record<string, unknown> = {},
  ): Promise<void> {
    await this.tenantDb.runWithTenant(tenantId, async (tx) => {
      await tx.featureFlag.upsert({
        where: {
          tenantId_featureKey: {
            tenantId,
            featureKey,
          },
        },
        create: {
          tenantId,
          featureKey,
          isEnabled,
          quotaLimits: quotaLimits as Prisma.InputJsonValue,
        },
        update: {
          isEnabled,
          quotaLimits: quotaLimits as Prisma.InputJsonValue,
          updatedAt: new Date(),
        },
      });
    });

    // Invalidate cache immediately
    this.cache.delete(`${tenantId}:${featureKey}`);
  }

  /**
   * Invalidate in-memory cache for a tenant.
   */
  clearCacheForTenant(tenantId: string): void {
    for (const key of this.cache.keys()) {
      if (key.startsWith(`${tenantId}:`)) {
        this.cache.delete(key);
      }
    }
  }
}
