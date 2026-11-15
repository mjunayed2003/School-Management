import { type ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TenantDbService } from '../../database/tenant-db.service.js';
import { FeatureFlagsService } from '../feature-flags.service.js';
import { APP_FEATURES } from '../feature-flags.types.js';
import { RequiresFeatureGuard } from '../requires-feature.guard.js';

describe('Feature Flags Engine & @RequiresFeature Guard', () => {
  const tenantBasicId = '11111111-1111-1111-1111-111111111111';
  const tenantPremiumId = '22222222-2222-2222-2222-222222222222';
  const tenantSuspendedId = '33333333-3333-3333-3333-333333333333';

  let mockTenantDb: TenantDbService;
  let featureFlagsService: FeatureFlagsService;
  let reflector: Reflector;
  let guard: RequiresFeatureGuard;

  // Mock DB store
  const mockTenantStore: Record<
    string,
    { plan: 'BASIC' | 'STANDARD' | 'PREMIUM'; status: string }
  > = {
    [tenantBasicId]: { plan: 'BASIC', status: 'ACTIVE' },
    [tenantPremiumId]: { plan: 'PREMIUM', status: 'ACTIVE' },
    [tenantSuspendedId]: { plan: 'PREMIUM', status: 'SUSPENDED' },
  };

  const mockOverrides: Record<string, boolean> = {};

  beforeEach(() => {
    for (const key of Object.keys(mockOverrides)) {
      delete mockOverrides[key];
    }

    mockTenantDb = {
      runWithTenant: vi.fn(async (_tenantId, handler) => {
        const fakeTx = {
          featureFlag: {
            findUnique: vi.fn(
              async ({
                where,
              }: {
                where: { tenantId_featureKey: { tenantId: string; featureKey: string } };
              }) => {
                const key = `${where.tenantId_featureKey.tenantId}:${where.tenantId_featureKey.featureKey}`;
                if (key in mockOverrides) {
                  return { isEnabled: mockOverrides[key] };
                }
                return null;
              },
            ),
          },
          tenant: {
            findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
              const record = mockTenantStore[where.id];
              return record ?? null;
            }),
          },
        };
        return handler(fakeTx as never);
      }),
    } as unknown as TenantDbService;

    featureFlagsService = new FeatureFlagsService(mockTenantDb);
    reflector = new Reflector();
    guard = new RequiresFeatureGuard(reflector, featureFlagsService);
  });

  describe('Server-side Feature Resolution', () => {
    it('enables features bundled with the BASIC plan', async () => {
      const enabled = await featureFlagsService.isFeatureEnabled(
        tenantBasicId,
        APP_FEATURES.HOMEWORK,
      );
      expect(enabled).toBe(true);
    });

    it('denies features outside the BASIC plan tier', async () => {
      const enabled = await featureFlagsService.isFeatureEnabled(
        tenantBasicId,
        APP_FEATURES.FULL_ACCOUNTING,
      );
      expect(enabled).toBe(false);
    });

    it('enables enterprise capabilities for PREMIUM plan tenants', async () => {
      const enabled = await featureFlagsService.isFeatureEnabled(
        tenantPremiumId,
        APP_FEATURES.FULL_ACCOUNTING,
      );
      expect(enabled).toBe(true);
    });

    it('denies all features for SUSPENDED tenants even on PREMIUM plan', async () => {
      const enabled = await featureFlagsService.isFeatureEnabled(
        tenantSuspendedId,
        APP_FEATURES.FULL_ACCOUNTING,
      );
      expect(enabled).toBe(false);
    });

    it('honors explicit per-tenant override enabling a feature on a lower plan', async () => {
      // Grant explicit override to BASIC tenant for FULL_ACCOUNTING
      mockOverrides[`${tenantBasicId}:${APP_FEATURES.FULL_ACCOUNTING}`] = true;

      const enabled = await featureFlagsService.isFeatureEnabled(
        tenantBasicId,
        APP_FEATURES.FULL_ACCOUNTING,
      );
      expect(enabled).toBe(true);
    });

    it('honors explicit per-tenant override disabling a feature on a higher plan', async () => {
      // Disable AI_FEATURES for PREMIUM tenant
      mockOverrides[`${tenantPremiumId}:${APP_FEATURES.AI_FEATURES}`] = false;

      const enabled = await featureFlagsService.isFeatureEnabled(
        tenantPremiumId,
        APP_FEATURES.AI_FEATURES,
      );
      expect(enabled).toBe(false);
    });
  });

  describe('@RequiresFeature Guard Enforcement', () => {
    function createMockContext(
      featureRequired: string | undefined,
      userPrincipal?: { tenantId?: string; sub?: string },
    ): ExecutionContext {
      vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(featureRequired);

      return {
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({
          getRequest: () => ({
            user: userPrincipal,
          }),
        }),
      } as unknown as ExecutionContext;
    }

    it('allows access when route does not require any feature flag', async () => {
      const ctx = createMockContext(undefined, { tenantId: tenantBasicId });
      const allowed = await guard.canActivate(ctx);
      expect(allowed).toBe(true);
    });

    it('throws UnauthorizedException if principal token lacks tenant context', async () => {
      const ctx = createMockContext(APP_FEATURES.FULL_ACCOUNTING, undefined);
      await expect(guard.canActivate(ctx)).rejects.toThrowError(UnauthorizedException);
    });

    it('blocks disabled feature with 403 Forbidden even with a valid authenticated token', async () => {
      // Basic tenant tries to access FULL_ACCOUNTING
      const ctx = createMockContext(APP_FEATURES.FULL_ACCOUNTING, {
        tenantId: tenantBasicId,
        sub: 'user-basic-principal',
      });

      await expect(guard.canActivate(ctx)).rejects.toThrowError(ForbiddenException);
    });

    it('allows access when feature is enabled for the tenant', async () => {
      // Premium tenant accesses FULL_ACCOUNTING
      const ctx = createMockContext(APP_FEATURES.FULL_ACCOUNTING, {
        tenantId: tenantPremiumId,
        sub: 'user-premium-principal',
      });

      const allowed = await guard.canActivate(ctx);
      expect(allowed).toBe(true);
    });
  });
});
