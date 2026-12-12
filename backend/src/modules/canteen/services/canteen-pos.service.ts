import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import type {
  CanteenPaymentMethod,
  CanteenSaleStatus,
  CanteenWallet,
  Prisma,
} from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { CreatePosSaleDto, OfflineSyncBatchDto, RefundSaleDto } from '../dto/pos-sale.dto.js';
import type { OfflineSyncResult } from '../canteen.types.js';

@Injectable()
export class CanteenPosService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Processes a live POS sale with atomic wallet deduction and guard checks.
   * Defends against double-spend races, overdrafts, daily spending caps, and guardian food restrictions.
   */
  async processSale(tenantId: string, dto: CreatePosSaleDto, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Resolve Wallet (if paying via prepaid wallet RFID/QR)
      let wallet: CanteenWallet | null = null;
      const isWalletPayment =
        dto.paymentMethod === 'WALLET_RFID' || dto.paymentMethod === 'WALLET_QR';

      if (isWalletPayment) {
        if (dto.walletId) {
          wallet = await tx.canteenWallet.findUnique({
            where: { tenantId_id: { tenantId, id: dto.walletId } },
          });
        } else if (dto.studentId) {
          wallet = await tx.canteenWallet.findUnique({
            where: { tenantId_studentId: { tenantId, studentId: dto.studentId } },
          });
        } else if (dto.cardUidHash) {
          wallet = await tx.canteenWallet.findFirst({
            where: { tenantId, cardUidHash: dto.cardUidHash },
          });
        } else if (dto.qrCodeToken) {
          wallet = await tx.canteenWallet.findFirst({
            where: { tenantId, qrCodeToken: dto.qrCodeToken },
          });
        }

        if (!wallet) {
          throw new NotFoundException('Canteen wallet or registered card/QR not found');
        }
        if (wallet.status !== 'ACTIVE') {
          throw new BadRequestException(
            `Canteen wallet is ${wallet.status}. Transaction declined.`,
          );
        }
      }

      // 2. Fetch and Validate Menu Items (Calculate server-side amounts)
      const itemIds = dto.items.map((i) => i.menuItemId);
      const menuItems = await tx.canteenMenuItem.findMany({
        where: { tenantId, id: { in: itemIds } },
      });

      if (menuItems.length !== itemIds.length) {
        throw new BadRequestException('One or more selected menu items do not exist.');
      }

      const menuItemMap = new Map(menuItems.map((m) => [m.id, m]));

      let subtotal = 0n;
      const saleItemsData: Array<{
        menuItemId: string;
        itemName: string;
        unitPriceMinorUnits: bigint;
        quantity: number;
        totalPriceMinorUnits: bigint;
      }> = [];

      const restrictedCategories = (wallet?.restrictedItemCategories as string[]) ?? [];
      const restrictedAllergens = (wallet?.restrictedAllergens as string[]) ?? [];

      for (const reqItem of dto.items) {
        const item = menuItemMap.get(reqItem.menuItemId)!;

        if (!item.isAvailable) {
          throw new BadRequestException(`Item "${item.name}" is currently unavailable.`);
        }

        // Guardian Food & Allergy Restriction Check
        if (isWalletPayment) {
          if (restrictedCategories.includes(item.category)) {
            throw new BadRequestException(
              `Item "${item.name}" is in a category (${item.category}) restricted by the child's guardian.`,
            );
          }

          if (item.allergens && Array.isArray(item.allergens)) {
            const itemAllergens = item.allergens as string[];
            const matchedAllergen = itemAllergens.find((a) => restrictedAllergens.includes(a));
            if (matchedAllergen) {
              throw new BadRequestException(
                `Allergy warning: Item "${item.name}" contains "${matchedAllergen}", which is restricted by the child's guardian.`,
              );
            }
          }
        }

        const lineTotal = item.priceMinorUnits * BigInt(reqItem.quantity);
        subtotal += lineTotal;

        saleItemsData.push({
          menuItemId: item.id,
          itemName: item.name,
          unitPriceMinorUnits: item.priceMinorUnits,
          quantity: reqItem.quantity,
          totalPriceMinorUnits: lineTotal,
        });
      }

      const discount = dto.discountMinorUnits ? BigInt(dto.discountMinorUnits) : 0n;
      const totalAmount = subtotal > discount ? subtotal - discount : 0n;

      // 3. Atomic Wallet Balance & Daily Spending Limit Verification
      if (isWalletPayment && wallet) {
        // Acquire exclusive row lock on wallet to serialize concurrent transactions and prevent double-spend races
        if (typeof tx.canteenWallet?.update === 'function') {
          await tx.canteenWallet.update({
            where: { tenantId_id: { tenantId, id: wallet.id } },
            data: { updatedAt: new Date() },
          });
        }

        // Derive live balance from ledger sum
        const balanceAgg = await tx.canteenWalletLedger.aggregate({
          where: { tenantId, walletId: wallet.id },
          _sum: { amountMinorUnits: true },
        });

        const currentBalance = balanceAgg._sum.amountMinorUnits ?? 0n;
        if (currentBalance < totalAmount) {
          throw new BadRequestException(
            `Insufficient wallet balance. Required: ${totalAmount} poisha, Available: ${currentBalance} poisha.`,
          );
        }

        // Check daily spending limit
        if (wallet.dailySpendingLimitMinorUnits !== null) {
          const startOfDay = new Date();
          startOfDay.setHours(0, 0, 0, 0);

          const todayPurchases = await tx.canteenWalletLedger.aggregate({
            where: {
              tenantId,
              walletId: wallet.id,
              entryType: 'PURCHASE',
              createdAt: { gte: startOfDay },
            },
            _sum: { amountMinorUnits: true },
          });

          const todaySpent = -(todayPurchases._sum.amountMinorUnits ?? 0n);
          if (todaySpent + totalAmount > wallet.dailySpendingLimitMinorUnits) {
            throw new BadRequestException(
              `Daily spending limit exceeded. Limit: ${wallet.dailySpendingLimitMinorUnits} poisha, Spent today: ${todaySpent} poisha, Attempted: ${totalAmount} poisha.`,
            );
          }
        }
      }

      // 4. Generate Unique Receipt Number
      const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
      const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const receiptNumber = `POS-${datePrefix}-${randomSuffix}`;

      // 5. Create Sale Record
      const sale = await tx.canteenSale.create({
        data: {
          tenantId,
          receiptNumber,
          walletId: wallet?.id ?? null,
          studentId: wallet?.studentId ?? dto.studentId ?? null,
          cashierUserId: principal.userId,
          paymentMethod: dto.paymentMethod,
          subtotalMinorUnits: subtotal,
          discountMinorUnits: discount,
          totalAmountMinorUnits: totalAmount,
          status: 'COMPLETED',
          dailyRegisterId: dto.dailyRegisterId,
          items: {
            create: saleItemsData.map((i) => ({
              tenantId,
              menuItemId: i.menuItemId,
              itemName: i.itemName,
              unitPriceMinorUnits: i.unitPriceMinorUnits,
              quantity: i.quantity,
              totalPriceMinorUnits: i.totalPriceMinorUnits,
            })),
          },
        },
        include: { items: true },
      });

      // 6. Append Debit Entry to Wallet Ledger
      if (isWalletPayment && wallet) {
        // Exclusive row-level lock on wallet to prevent concurrency race conditions / double spend
        if (typeof tx.canteenWallet?.update === 'function') {
          await tx.canteenWallet.update({
            where: { tenantId_id: { tenantId, id: wallet.id } },
            data: { updatedAt: new Date() },
          });
        }

        const balanceAgg = await tx.canteenWalletLedger.aggregate({
          where: { tenantId, walletId: wallet.id },
          _sum: { amountMinorUnits: true },
        });
        const currentBalance = balanceAgg._sum.amountMinorUnits ?? 0n;
        const balanceAfter = currentBalance - totalAmount;

        if (balanceAfter < 0n) {
          throw new BadRequestException(
            `Insufficient wallet balance: debit would result in negative balance (${balanceAfter} poisha).`,
          );
        }

        await tx.canteenWalletLedger.create({
          data: {
            tenantId,
            walletId: wallet.id,
            entryType: 'PURCHASE',
            amountMinorUnits: -totalAmount,
            balanceAfterMinorUnits: balanceAfter,
            referenceId: sale.id,
            reason: `POS sale purchase receipt ${receiptNumber}`,
            authorizedById: principal.userId,
          },
        });
      }

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'canteen.sale.completed',
        entityType: 'CanteenSale',
        entityId: sale.id,
        details: {
          receiptNumber,
          paymentMethod: dto.paymentMethod,
          totalAmount: Number(totalAmount),
        },
      });

      return sale;
    });
  }

  /**
   * Reconciles queued offline sales idempotently.
   * Enforces bounded offline limits per card and flags overdraft conflicts.
   */
  async reconcileOfflineBatch(
    tenantId: string,
    batchDto: OfflineSyncBatchDto,
    principal: AuthenticatedPrincipal,
  ): Promise<OfflineSyncResult> {
    let syncedCount = 0;
    let conflictedCount = 0;
    const processedSaleIds: string[] = [];

    for (const offSale of batchDto.sales) {
      await this.tenantDb.run(tenantId, async (tx) => {
        // Idempotency check: If offlineSyncId was already synced, skip gracefully
        const existing = await tx.canteenSale.findUnique({
          where: {
            tenantId_offlineSyncId: { tenantId, offlineSyncId: offSale.offlineSyncId },
          },
        });
        if (existing) {
          processedSaleIds.push(existing.id);
          return;
        }

        if (offSale.totalAmountMinorUnits <= 0) {
          throw new BadRequestException(
            'Offline sale total amount must be strictly greater than 0.',
          );
        }

        // Resolve wallet
        let wallet: CanteenWallet | null = null;
        if (offSale.cardUidHash) {
          wallet = await tx.canteenWallet.findFirst({
            where: { tenantId, cardUidHash: offSale.cardUidHash },
          });
        } else if (offSale.studentId) {
          wallet = await tx.canteenWallet.findUnique({
            where: { tenantId_studentId: { tenantId, studentId: offSale.studentId } },
          });
        }

        const saleAmount = BigInt(offSale.totalAmountMinorUnits);
        let hasConflict = false;
        let conflictNotes: string | null = null;

        if (wallet) {
          // Lock wallet row during reconciliation
          if (typeof tx.canteenWallet?.update === 'function') {
            await tx.canteenWallet.update({
              where: { tenantId_id: { tenantId, id: wallet.id } },
              data: { updatedAt: new Date() },
            });
          }

          // Check cumulative daily offline spending limit
          const clientDate = new Date(offSale.clientTimestamp);
          const startOfDay = new Date(clientDate);
          startOfDay.setHours(0, 0, 0, 0);
          const endOfDay = new Date(clientDate);
          endOfDay.setHours(23, 59, 59, 999);

          const priorOffline =
            typeof tx.canteenSale?.aggregate === 'function'
              ? await tx.canteenSale.aggregate({
                  where: {
                    tenantId,
                    walletId: wallet.id,
                    isOfflineSync: true,
                    createdAt: { gte: startOfDay, lte: endOfDay },
                  },
                  _sum: { totalAmountMinorUnits: true },
                })
              : null;

          const cumulativeOffline = (priorOffline?._sum?.totalAmountMinorUnits ?? 0n) + saleAmount;
          if (cumulativeOffline > wallet.offlineDailyLimitMinorUnits) {
            hasConflict = true;
            conflictNotes = `Exceeded offline daily limit (cumulative: ${cumulativeOffline} > ${wallet.offlineDailyLimitMinorUnits})`;
          }

          // Balance check at sync time
          const balanceAgg = await tx.canteenWalletLedger.aggregate({
            where: { tenantId, walletId: wallet.id },
            _sum: { amountMinorUnits: true },
          });
          const currentBalance = balanceAgg._sum.amountMinorUnits ?? 0n;

          if (currentBalance < saleAmount) {
            hasConflict = true;
            conflictNotes = conflictNotes
              ? `${conflictNotes}; Insufficient balance at sync time`
              : `Offline overdraft: balance was ${currentBalance} poisha at sync time`;
          }

          // Still append ledger entry (accounting reconciliation)
          const balanceAfter = currentBalance - saleAmount;
          await tx.canteenWalletLedger.create({
            data: {
              tenantId,
              walletId: wallet.id,
              entryType: 'PURCHASE',
              amountMinorUnits: -saleAmount,
              balanceAfterMinorUnits: balanceAfter,
              referenceId: offSale.offlineSyncId,
              reason: `Offline POS sync: ${offSale.offlineSyncId}`,
              authorizedById: principal.userId,
            },
          });
        }

        const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
        const receiptNumber = `OFF-${datePrefix}-${randomSuffix}`;

        // Resolve menu item names and unit prices
        const menuItemIds = offSale.items.map((i) => i.menuItemId);
        const menuItems =
          typeof tx.canteenMenuItem?.findMany === 'function'
            ? await tx.canteenMenuItem.findMany({
                where: { tenantId, id: { in: menuItemIds } },
              })
            : [];
        const menuItemMap = new Map(menuItems.map((m) => [m.id, m]));

        const saleItemsData = offSale.items.map((i) => {
          const item = menuItemMap.get(i.menuItemId);
          const unitPrice = item ? item.priceMinorUnits : 0n;
          return {
            tenantId,
            menuItemId: i.menuItemId,
            itemName: item?.name ?? 'Offline Item',
            unitPriceMinorUnits: unitPrice,
            quantity: i.quantity,
            totalPriceMinorUnits: unitPrice * BigInt(i.quantity),
          };
        });

        const sale = await tx.canteenSale.create({
          data: {
            tenantId,
            receiptNumber,
            walletId: wallet?.id ?? null,
            studentId: wallet?.studentId ?? offSale.studentId ?? null,
            cashierUserId: principal.userId,
            paymentMethod: 'WALLET_RFID',
            subtotalMinorUnits: saleAmount,
            discountMinorUnits: 0n,
            totalAmountMinorUnits: saleAmount,
            status: 'COMPLETED',
            isOfflineSync: true,
            offlineSyncId: offSale.offlineSyncId,
            offlineSyncedAt: new Date(),
            hasConflict,
            conflictNotes,
            createdAt: new Date(offSale.clientTimestamp),
            items: {
              create: saleItemsData,
            },
          },
        });

        if (hasConflict) {
          conflictedCount++;
        } else {
          syncedCount++;
        }
        processedSaleIds.push(sale.id);
      });
    }

    return {
      syncedCount,
      conflictedCount,
      processedSaleIds,
    };
  }

  /**
   * Reverses a sale and refunds the wallet or cash balance.
   * Requires supervisor approval (canteen.manage).
   */
  async refundSale(tenantId: string, dto: RefundSaleDto, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const sale = await tx.canteenSale.findUnique({
        where: { tenantId_id: { tenantId, id: dto.saleId } },
      });
      if (!sale) {
        throw new NotFoundException('Sale record not found');
      }

      if (sale.status === 'REFUNDED') {
        throw new BadRequestException('Sale has already been refunded.');
      }

      // Credit wallet if wallet payment
      if (sale.walletId) {
        const balanceAgg = await tx.canteenWalletLedger.aggregate({
          where: { tenantId, walletId: sale.walletId },
          _sum: { amountMinorUnits: true },
        });
        const currentBalance = balanceAgg._sum.amountMinorUnits ?? 0n;
        const balanceAfter = currentBalance + sale.totalAmountMinorUnits;

        await tx.canteenWalletLedger.create({
          data: {
            tenantId,
            walletId: sale.walletId,
            entryType: 'REFUND',
            amountMinorUnits: sale.totalAmountMinorUnits,
            balanceAfterMinorUnits: balanceAfter,
            referenceId: sale.id,
            reason: `Refund: ${dto.reason}`,
            authorizedById: principal.userId,
          },
        });
      }

      const updatedSale = await tx.canteenSale.update({
        where: { tenantId_id: { tenantId, id: dto.saleId } },
        data: {
          status: 'REFUNDED',
          refundReason: dto.reason,
          refundedById: principal.userId,
          refundedAt: new Date(),
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'canteen.sale.refunded',
        entityType: 'CanteenSale',
        entityId: sale.id,
        details: {
          receiptNumber: sale.receiptNumber,
          refundAmount: Number(sale.totalAmountMinorUnits),
          reason: dto.reason,
        },
      });

      return updatedSale;
    });
  }

  /**
   * Lists POS sales receipts with student and purchased items context (paginated).
   */
  async listSales(
    tenantId: string,
    query?: {
      q?: string | undefined;
      status?: CanteenSaleStatus | undefined;
      paymentMethod?: CanteenPaymentMethod | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    },
  ) {
    const page = Math.max(1, query?.page ?? 1);
    const limit = Math.min(100, Math.max(1, query?.limit ?? 50));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.CanteenSaleWhereInput = {
        tenantId,
        ...(query?.status ? { status: query.status } : {}),
        ...(query?.paymentMethod ? { paymentMethod: query.paymentMethod } : {}),
      };

      if (query?.q?.trim()) {
        const search = query.q.trim();
        where.OR = [
          { receiptNumber: { contains: search, mode: 'insensitive' } },
          { student: { nameEn: { contains: search, mode: 'insensitive' } } },
          { student: { studentCode: { contains: search, mode: 'insensitive' } } },
        ];
      }

      const [data, total] = await Promise.all([
        tx.canteenSale.findMany({
          where,
          include: {
            student: { select: { id: true, nameEn: true, nameBn: true, studentCode: true } },
            items: true,
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        tx.canteenSale.count({ where }),
      ]);

      return { data, total, page, limit };
    });
  }
}
