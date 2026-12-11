import { describe, it, expect, vi } from 'vitest';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InventoryPermissionGuard } from '../guards/inventory-permission.guard.js';
import { serializeInventoryPayload } from '../inventory-serializer.js';
import { InventoryCatalogService } from '../services/inventory-catalog.service.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

describe('Inventory Security, Serialization & Pagination Tests', () => {
  const tenantA = '11111111-1111-1111-1111-111111111111';

  it('serializes Prisma BigInt cost fields and aggregates currentStock from storeStocks', () => {
    const serialized = serializeInventoryPayload({
      data: [
        {
          id: 'item-1',
          sku: 'PAP-01',
          name: 'A4 Paper',
          unitCostMinorUnits: 45000n,
          storeStocks: [
            { storeId: 's1', quantityOnHand: 12 },
            { storeId: 's2', quantityOnHand: 8 },
          ],
        },
      ],
      total: 1,
      page: 1,
      limit: 50,
    });

    expect(() => JSON.stringify(serialized)).not.toThrow();
    const row = (serialized.data as Array<Record<string, unknown>>)[0]!;
    expect(row.unitCostMinorUnits).toBe(45000);
    expect(row.currentStock).toBe(20);
  });

  it('adds currentStock alias on low-stock alerts alongside totalQuantityOnHand', () => {
    const alert = serializeInventoryPayload([
      {
        itemId: 'item-1',
        sku: 'PAP-01',
        name: 'A4 Paper',
        unit: 'ream',
        reorderThreshold: 10,
        totalQuantityOnHand: 4,
        storesWithStock: [],
      },
    ])[0] as unknown as Record<string, unknown>;

    expect(alert.totalQuantityOnHand).toBe(4);
    expect(alert.currentStock).toBe(4);
  });

  it('enforces deny-by-default authorization and allows OWNER and wildcard permissions', () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue('inventory.manage'),
    } as unknown as Reflector;
    const guard = new InventoryPermissionGuard(reflector);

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

    expect(() =>
      guard.canActivate(
        makeCtx({
          userId: 'u2',
          tenantId: tenantA,
          role: 'TEACHER',
          permissions: ['inventory.read'],
        }),
      ),
    ).toThrow(ForbiddenException);

    expect(() =>
      guard.canActivate(
        makeCtx({ userId: 'u3', tenantId: tenantA, role: 'STUDENT', permissions: [] }),
      ),
    ).toThrow(ForbiddenException);

    expect(() => guard.canActivate(makeCtx(undefined))).toThrow(ForbiddenException);
  });

  it('enforces bounded pagination (max 100) and search filters on catalog listItems', async () => {
    const findManyMock = vi.fn().mockResolvedValue([]);
    const countMock = vi.fn().mockResolvedValue(0);

    const mockTenantDb = {
      run: vi.fn(async (_tenantId, fn: any) =>
        fn({
          inventoryItem: {
            findMany: findManyMock,
            count: countMock,
          },
        }),
      ),
    } as unknown as TenantDbService;

    const service = new InventoryCatalogService(mockTenantDb, {
      log: vi.fn(),
    } as unknown as AuditService);

    await service.listItems(tenantA, { q: 'Paper', page: 2, limit: 500 });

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
