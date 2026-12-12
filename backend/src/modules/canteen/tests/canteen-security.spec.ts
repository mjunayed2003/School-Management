import { describe, it, expect, vi } from 'vitest';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CanteenPermissionGuard } from '../guards/canteen-permission.guard.js';
import { serializeCanteenPayload } from '../canteen-serializer.js';
import { CanteenPosService } from '../services/canteen-pos.service.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

describe('Canteen Serialization, RBAC & Sales Pagination Tests', () => {
  const tenantA = '11111111-1111-1111-1111-111111111111';

  it('serializes wallet BigInt fields and populates id and balanceMinorUnits aliases', () => {
    const wallet = serializeCanteenPayload({
      walletId: 'wallet-1',
      studentId: 'stu-1',
      currentBalanceMinorUnits: 50000n,
      dailySpendingLimitMinorUnits: 20000n,
      todaySpentMinorUnits: 5000n,
      remainingDailyLimitMinorUnits: 15000n,
    }) as Record<string, unknown>;

    expect(() => JSON.stringify(wallet)).not.toThrow();
    expect(wallet.id).toBe('wallet-1');
    expect(wallet.balanceMinorUnits).toBe(50000);
    expect(wallet.currentBalanceMinorUnits).toBe(50000);
    expect(wallet.dailySpendingLimitMinorUnits).toBe(20000);
  });

  it('computes expectedCashMinorUnits on serialized daily registers', () => {
    const reg = serializeCanteenPayload({
      id: 'reg-1',
      status: 'OPEN',
      openingCashMinorUnits: 100000n,
      totalCashSalesMinorUnits: 45000n,
      totalWalletSalesMinorUnits: 20000n,
    }) as Record<string, unknown>;

    expect(() => JSON.stringify(reg)).not.toThrow();
    expect(reg.expectedCashMinorUnits).toBe(145000);
  });

  it('allows OWNER and canteen.pos alias while blocking TEACHER escalation on canteen.manage', () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue('canteen.sell'),
    } as unknown as Reflector;
    const guard = new CanteenPermissionGuard(reflector);

    const makeCtx = (principal?: Partial<AuthenticatedPrincipal>) =>
      ({
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({
          getRequest: () => ({ user: principal }),
        }),
      }) as unknown as ExecutionContext;

    expect(guard.canActivate(makeCtx({ userId: 'u1', tenantId: tenantA, role: 'OWNER' }))).toBe(
      true,
    );

    expect(
      guard.canActivate(
        makeCtx({ userId: 'u2', tenantId: tenantA, role: 'STAFF', permissions: ['canteen.pos'] }),
      ),
    ).toBe(true);

    (reflector.getAllAndOverride as ReturnType<typeof vi.fn>).mockReturnValue('canteen.manage');
    expect(() =>
      guard.canActivate(
        makeCtx({ userId: 'u3', tenantId: tenantA, role: 'TEACHER', permissions: ['canteen.pos'] }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('enforces bounded pagination (max 100) and search filters on listSales', async () => {
    const findManyMock = vi.fn().mockResolvedValue([]);
    const countMock = vi.fn().mockResolvedValue(0);

    const mockTenantDb = {
      run: vi.fn(async (_tenantId, fn: any) =>
        fn({
          canteenSale: {
            findMany: findManyMock,
            count: countMock,
          },
        }),
      ),
    } as unknown as TenantDbService;

    const service = new CanteenPosService(mockTenantDb, {
      log: vi.fn(),
    } as unknown as AuditService);

    await service.listSales(tenantA, { q: 'POS-2026', page: 2, limit: 250 });

    expect(findManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 100,
        skip: 100,
        where: expect.objectContaining({
          tenantId: tenantA,
          OR: expect.any(Array),
        }),
      }),
    );
  });
});
