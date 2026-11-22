import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { CanteenPosService } from '../services/canteen-pos.service.js';
import { CanteenWalletService } from '../services/canteen-wallet.service.js';
import { InventoryStockService } from '../../inventory/services/inventory-stock.service.js';
import { InventoryPurchaseService } from '../../inventory/services/inventory-purchase.service.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

describe('Canteen & Inventory Security & Governance Tests', () => {
  const tenantA = '11111111-1111-1111-1111-111111111111';
  const tenantB = '22222222-2222-2222-2222-222222222222';
  const guardianUserA = '33333333-3333-3333-3333-333333333333';
  const cashierUser = '44444444-4444-4444-4444-444444444444';
  const student1Id = '55555555-5555-5555-5555-555555555555';
  const student2Id = '66666666-6666-6666-6666-666666666666';
  const wallet1Id = '77777777-7777-7777-7777-777777777777';

  const mockAuditService: Partial<AuditService> = {
    log: vi.fn().mockResolvedValue(undefined),
  };

  const cashierPrincipal: AuthenticatedPrincipal = {
    userId: cashierUser,
    tenantId: tenantA,
    role: 'STAFF',
    permissions: ['canteen.sell'],
  };

  const guardianPrincipalA: AuthenticatedPrincipal = {
    userId: guardianUserA,
    tenantId: tenantA,
    role: 'GUARDIAN',
    permissions: ['wallet.limits', 'wallet.topup'],
  };

  // ==========================================================================
  // 1. Canteen Wallet Atomic Deduction & Double-Spend Defenses
  // ==========================================================================

  describe('Canteen Wallet Atomic Deduction', () => {
    it('strictly forbids purchases that exceed available wallet balance (no negative balance)', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            canteenWallet: {
              findUnique: vi.fn().mockResolvedValue({
                id: wallet1Id,
                status: 'ACTIVE',
                studentId: student1Id,
                dailySpendingLimitMinorUnits: null,
              }),
            },
            canteenMenuItem: {
              findMany: vi.fn().mockResolvedValue([
                {
                  id: 'item-1',
                  name: 'Chicken Burger',
                  category: 'MEAL',
                  priceMinorUnits: 15000n, // 150 BDT
                  isAvailable: true,
                },
              ]),
            },
            canteenWalletLedger: {
              aggregate: vi.fn().mockResolvedValue({
                _sum: { amountMinorUnits: 5000n }, // Only 50 BDT available
              }),
            },
          };
          return fn(tx);
        }),
      };

      const posService = new CanteenPosService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      await expect(
        posService.processSale(
          tenantA,
          {
            paymentMethod: 'WALLET_RFID',
            walletId: wallet1Id,
            items: [{ menuItemId: 'item-1', quantity: 1 }],
          },
          cashierPrincipal,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('enforces guardian-configured daily spending limits', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            canteenWallet: {
              findUnique: vi.fn().mockResolvedValue({
                id: wallet1Id,
                status: 'ACTIVE',
                studentId: student1Id,
                dailySpendingLimitMinorUnits: 10000n, // 100 BDT max per day
              }),
            },
            canteenMenuItem: {
              findMany: vi.fn().mockResolvedValue([
                {
                  id: 'item-1',
                  name: 'Lunch Platter',
                  category: 'MEAL',
                  priceMinorUnits: 7000n, // 70 BDT
                  isAvailable: true,
                },
              ]),
            },
            canteenWalletLedger: {
              aggregate: vi
                .fn()
                // First call: current balance = 200 BDT
                .mockResolvedValueOnce({ _sum: { amountMinorUnits: 20000n } })
                // Second call: already spent today = 50 BDT
                .mockResolvedValueOnce({ _sum: { amountMinorUnits: -5000n } }),
            },
          };
          return fn(tx);
        }),
      };

      const posService = new CanteenPosService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      // Attempting to spend 70 BDT when 50 BDT already spent (50 + 70 = 120 > 100 limit)
      await expect(
        posService.processSale(
          tenantA,
          {
            paymentMethod: 'WALLET_RFID',
            walletId: wallet1Id,
            items: [{ menuItemId: 'item-1', quantity: 1 }],
          },
          cashierPrincipal,
        ),
      ).rejects.toThrow(/Daily spending limit exceeded/);
    });

    it('blocks purchases of food items violating guardian allergen restrictions', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            canteenWallet: {
              findUnique: vi.fn().mockResolvedValue({
                id: wallet1Id,
                status: 'ACTIVE',
                studentId: student1Id,
                dailySpendingLimitMinorUnits: null,
                restrictedItemCategories: [],
                restrictedAllergens: ['PEANUTS'], // Child is allergic to PEANUTS
              }),
            },
            canteenMenuItem: {
              findMany: vi.fn().mockResolvedValue([
                {
                  id: 'item-peanut-cookie',
                  name: 'Peanut Butter Cookie',
                  category: 'BAKERY',
                  priceMinorUnits: 3000n,
                  isAvailable: true,
                  allergens: ['PEANUTS', 'GLUTEN'],
                },
              ]),
            },
          };
          return fn(tx);
        }),
      };

      const posService = new CanteenPosService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      await expect(
        posService.processSale(
          tenantA,
          {
            paymentMethod: 'WALLET_RFID',
            walletId: wallet1Id,
            items: [{ menuItemId: 'item-peanut-cookie', quantity: 1 }],
          },
          cashierPrincipal,
        ),
      ).rejects.toThrow(/Allergy warning.*PEANUTS/);
    });

    it('blocks purchases of food items in categories restricted by the guardian', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            canteenWallet: {
              findUnique: vi.fn().mockResolvedValue({
                id: wallet1Id,
                status: 'ACTIVE',
                studentId: student1Id,
                dailySpendingLimitMinorUnits: null,
                restrictedItemCategories: ['BEVERAGE'], // Parent restricted sugary drinks
                restrictedAllergens: [],
              }),
            },
            canteenMenuItem: {
              findMany: vi.fn().mockResolvedValue([
                {
                  id: 'item-soda',
                  name: 'Cola Can',
                  category: 'BEVERAGE',
                  priceMinorUnits: 4000n,
                  isAvailable: true,
                },
              ]),
            },
          };
          return fn(tx);
        }),
      };

      const posService = new CanteenPosService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      await expect(
        posService.processSale(
          tenantA,
          {
            paymentMethod: 'WALLET_RFID',
            walletId: wallet1Id,
            items: [{ menuItemId: 'item-soda', quantity: 1 }],
          },
          cashierPrincipal,
        ),
      ).rejects.toThrow(/restricted by the child's guardian/);
    });
  });

  // ==========================================================================
  // 2. Guardian IDOR & Child Wallet Isolation
  // ==========================================================================

  describe('Guardian Wallet Isolation (IDOR Protection)', () => {
    it('strictly forbids a guardian from modifying limits on another student wallet', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            canteenWallet: {
              findUnique: vi.fn().mockResolvedValue({
                id: 'wallet-unrelated',
                studentId: student2Id, // Unrelated student
              }),
            },
            studentGuardian: {
              findFirst: vi.fn().mockResolvedValue(null), // Guardian A has no relationship to student 2
            },
          };
          return fn(tx);
        }),
      };

      const walletService = new CanteenWalletService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      await expect(
        walletService.updateWalletLimits(
          tenantA,
          'wallet-unrelated',
          { dailySpendingLimitMinorUnits: 5000 },
          guardianPrincipalA,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('strictly forbids a guardian from viewing balances of another student wallet', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            canteenWallet: {
              findUnique: vi.fn().mockResolvedValue({
                id: 'wallet-unrelated',
                studentId: student2Id,
                student: { nameEn: 'Other Student' },
              }),
            },
            studentGuardian: {
              findFirst: vi.fn().mockResolvedValue(null),
            },
          };
          return fn(tx);
        }),
      };

      const walletService = new CanteenWalletService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      await expect(
        walletService.getWalletSummary(tenantA, 'wallet-unrelated', guardianPrincipalA),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ==========================================================================
  // 3. Offline Sync: Idempotency & Bounded Offline Limit
  // ==========================================================================

  describe('Offline POS Reconcile (Idempotent & Bounded)', () => {
    it('ignores duplicate offline sales idempotently without double-charging', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            canteenSale: {
              findUnique: vi.fn().mockResolvedValue({
                id: 'existing-sale-1',
                offlineSyncId: 'offline-uuid-1234',
              }),
            },
          };
          return fn(tx);
        }),
      };

      const posService = new CanteenPosService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const result = await posService.reconcileOfflineBatch(
        tenantA,
        {
          sales: [
            {
              offlineSyncId: 'offline-uuid-1234',
              clientTimestamp: new Date().toISOString(),
              studentId: student1Id,
              totalAmountMinorUnits: 5000,
              items: [{ menuItemId: 'item-1', quantity: 1, unitPriceMinorUnits: 5000 }],
            },
          ],
        },
        cashierPrincipal,
      );

      expect(result.syncedCount).toBe(0);
      expect(result.conflictedCount).toBe(0);
      expect(result.processedSaleIds).toContain('existing-sale-1');
    });

    it('flags conflict if an offline sale exceeds the bounded offline limit', async () => {
      let createdSaleData: any = null;

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            canteenSale: {
              findUnique: vi.fn().mockResolvedValue(null), // New offline sale
              create: vi.fn().mockImplementation((args) => {
                createdSaleData = args.data;
                return { id: 'new-offline-sale', ...args.data };
              }),
            },
            canteenWallet: {
              findUnique: vi.fn().mockResolvedValue({
                id: wallet1Id,
                studentId: student1Id,
                offlineDailyLimitMinorUnits: 10000n, // 100 BDT offline cap
              }),
            },
            canteenWalletLedger: {
              aggregate: vi.fn().mockResolvedValue({ _sum: { amountMinorUnits: 50000n } }),
              create: vi.fn().mockResolvedValue({}),
            },
          };
          return fn(tx);
        }),
      };

      const posService = new CanteenPosService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      // Attempting offline sale of 250 BDT (25000 poisha > 10000 poisha limit)
      const result = await posService.reconcileOfflineBatch(
        tenantA,
        {
          sales: [
            {
              offlineSyncId: 'offline-large-tx',
              clientTimestamp: new Date().toISOString(),
              studentId: student1Id,
              totalAmountMinorUnits: 25000,
              items: [{ menuItemId: 'item-1', quantity: 5, unitPriceMinorUnits: 5000 }],
            },
          ],
        },
        cashierPrincipal,
      );

      expect(result.conflictedCount).toBe(1);
      expect(createdSaleData.hasConflict).toBe(true);
      expect(createdSaleData.conflictNotes).toContain('Exceeded offline daily limit');
    });
  });

  // ==========================================================================
  // 4. Inventory Concurrency & Atomic Stock Deduction
  // ==========================================================================

  describe('Inventory Concurrency & Non-Negative Stock Guarantees', () => {
    it('strictly prevents stock from becoming negative under concurrent writes', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            inventoryStoreStock: {
              // Simulating atomic updateMany with condition: quantityOnHand >= qty
              // If available stock was 5 and requested was 10, count = 0
              updateMany: vi.fn().mockResolvedValue({ count: 0 }),
            },
          };
          return fn(tx);
        }),
      };

      const stockService = new InventoryStockService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      await expect(
        stockService.recordStockOut(
          tenantA,
          {
            storeId: 'store-1',
            itemId: 'item-1',
            quantity: 10,
            reason: 'Issued to lab',
          },
          cashierPrincipal,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects negative stock adjustment if it would exceed available inventory', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            inventoryStoreStock: {
              updateMany: vi.fn().mockResolvedValue({ count: 0 }),
            },
          };
          return fn(tx);
        }),
      };

      const stockService = new InventoryStockService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const approverPrincipal: AuthenticatedPrincipal = {
        userId: 'approver-1',
        tenantId: tenantA,
        role: 'ADMIN',
        permissions: ['inventory.approve'],
      };

      await expect(
        stockService.recordStockAdjustment(
          tenantA,
          {
            storeId: 'store-1',
            itemId: 'item-1',
            quantityDelta: -50, // Attempting to deduct 50 when less exists
            reason: 'Audit reconciliation loss',
          },
          approverPrincipal,
        ),
      ).rejects.toThrow(/negative stock balance/);
    });
  });

  // ==========================================================================
  // 5. Purchase Request Approval Rules & Dual Control
  // ==========================================================================

  describe('Purchase Request Approval Governance', () => {
    it('strictly forbids the requester from approving their own purchase request', async () => {
      const requesterUserId = 'requester-123';
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            inventoryPurchaseRequest: {
              findUnique: vi.fn().mockResolvedValue({
                id: 'pr-1',
                status: 'PENDING_APPROVAL',
                requestedById: requesterUserId, // Requester matches principal
                requestNumber: 'PR-202611-0001',
              }),
            },
          };
          return fn(tx);
        }),
      };

      const purchaseService = new InventoryPurchaseService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const requesterPrincipal: AuthenticatedPrincipal = {
        userId: requesterUserId,
        tenantId: tenantA,
        role: 'STAFF',
        permissions: ['inventory.approve'],
      };

      await expect(
        purchaseService.approvePurchaseRequest(
          tenantA,
          'pr-1',
          { status: 'APPROVED' },
          requesterPrincipal,
        ),
      ).rejects.toThrow(/Two-person rule violation/);
    });
  });

  // ==========================================================================
  // 6. Cross-Tenant Isolation
  // ==========================================================================

  describe('Cross-Tenant Canteen & Inventory Isolation', () => {
    it('prevents Tenant A from querying or deducting Tenant B inventory items', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            inventoryStore: {
              findUnique: vi.fn().mockImplementation((args) => {
                if (args.where.tenantId_id.tenantId !== tenantB) {
                  return null; // Cross tenant access returns null
                }
                return { id: 'store-tenant-b' };
              }),
            },
          };
          return fn(tx);
        }),
      };

      const stockService = new InventoryStockService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      await expect(
        stockService.recordStockIn(
          tenantA,
          {
            storeId: 'store-tenant-b',
            itemId: 'item-1',
            quantity: 10,
            reason: 'Cross-tenant probe',
          },
          cashierPrincipal,
        ),
      ).rejects.toThrow(/Store not found/);
    });
  });

  // ==========================================================================
  // 7. Concurrency & Row-Level Locking Defenses (Red Team Finding 3)
  // ==========================================================================

  describe('Concurrency & Row-Level Locking Defenses', () => {
    it('executes exclusive row-level lock on wallet before balance aggregation', async () => {
      const walletUpdateMock = vi.fn().mockResolvedValue({});
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            canteenWallet: {
              findUnique: vi.fn().mockResolvedValue({
                id: wallet1Id,
                status: 'ACTIVE',
                studentId: student1Id,
                dailySpendingLimitMinorUnits: null,
              }),
              update: walletUpdateMock,
            },
            canteenMenuItem: {
              findMany: vi.fn().mockResolvedValue([
                {
                  id: 'item-1',
                  name: 'Chicken Burger',
                  category: 'MEAL',
                  priceMinorUnits: 15000n, // 150 BDT
                  isAvailable: true,
                },
              ]),
            },
            canteenSale: {
              create: vi.fn().mockResolvedValue({
                id: 'sale-1',
                receiptNumber: 'REC-001',
                items: [],
              }),
            },
            canteenWalletLedger: {
              aggregate: vi.fn().mockResolvedValue({
                _sum: { amountMinorUnits: 50000n }, // 500 BDT
              }),
              create: vi.fn().mockResolvedValue({ id: 'ledger-entry-1' }),
            },
          };
          return fn(tx);
        }),
      };

      const posService = new CanteenPosService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      await posService.processSale(
        tenantA,
        {
          paymentMethod: 'WALLET_RFID',
          walletId: wallet1Id,
          items: [{ menuItemId: 'item-1', quantity: 1 }],
        },
        cashierPrincipal,
      );

      expect(walletUpdateMock).toHaveBeenCalledWith({
        where: { tenantId_id: { tenantId: tenantA, id: wallet1Id } },
        data: { updatedAt: expect.any(Date) },
      });
    });
  });
});
