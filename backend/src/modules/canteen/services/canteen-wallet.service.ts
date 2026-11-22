import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { CreateWalletDto, TopupWalletDto, UpdateWalletLimitsDto } from '../dto/wallet.dto.js';
import type { WalletBalanceSummary } from '../canteen.types.js';

@Injectable()
export class CanteenWalletService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Registers a prepaid wallet for a student.
   */
  async createWallet(tenantId: string, dto: CreateWalletDto, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const student = await tx.student.findUnique({
        where: { tenantId_id: { tenantId, id: dto.studentId } },
      });
      if (!student) {
        throw new NotFoundException('Student not found');
      }

      const existing = await tx.canteenWallet.findUnique({
        where: { tenantId_studentId: { tenantId, studentId: dto.studentId } },
      });
      if (existing) {
        throw new BadRequestException('Student already has a canteen wallet');
      }

      const wallet = await tx.canteenWallet.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          cardUidHash: dto.cardUidHash,
          qrCodeToken: dto.qrCodeToken,
          status: 'ACTIVE',
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'canteen.wallet.created',
        entityType: 'CanteenWallet',
        entityId: wallet.id,
        details: { studentId: dto.studentId },
      });

      return wallet;
    });
  }

  /**
   * Adds funds to a wallet via an append-only ledger credit.
   * Enforces idempotency via idempotencyKey.
   */
  async topupWallet(tenantId: string, dto: TopupWalletDto, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const wallet = await tx.canteenWallet.findUnique({
        where: { tenantId_id: { tenantId, id: dto.walletId } },
        include: { student: true },
      });
      if (!wallet) {
        throw new NotFoundException('Canteen wallet not found');
      }
      if (wallet.status !== 'ACTIVE') {
        throw new BadRequestException(`Cannot top up a wallet with status ${wallet.status}`);
      }

      // Guardian check: If principal is GUARDIAN, must be guardian of this child
      if (principal.role === 'GUARDIAN') {
        const relation = await tx.studentGuardian.findFirst({
          where: {
            tenantId,
            studentId: wallet.studentId,
            guardian: { userId: principal.userId },
          },
        });
        if (!relation) {
          throw new ForbiddenException(
            'Access denied: You are not authorized to top up this student wallet.',
          );
        }
      }

      // Check idempotency key to prevent double credits
      const existingEntry = await tx.canteenWalletLedger.findUnique({
        where: {
          tenantId_walletId_idempotencyKey: {
            tenantId,
            walletId: dto.walletId,
            idempotencyKey: dto.idempotencyKey,
          },
        },
      });
      if (existingEntry) {
        return existingEntry; // Idempotent replay
      }

      // Exclusive row-level lock on wallet to prevent concurrency race conditions during top-up balance calculation
      if (typeof tx.canteenWallet?.update === 'function') {
        await tx.canteenWallet.update({
          where: { tenantId_id: { tenantId, id: dto.walletId } },
          data: { updatedAt: new Date() },
        });
      }

      // Derive current balance from ledger sum
      const ledgerSum = await tx.canteenWalletLedger.aggregate({
        where: { tenantId, walletId: dto.walletId },
        _sum: { amountMinorUnits: true },
      });

      const currentBalance = ledgerSum._sum.amountMinorUnits ?? 0n;
      const creditAmount = BigInt(dto.amountMinorUnits);
      const balanceAfter = currentBalance + creditAmount;

      const ledgerEntry = await tx.canteenWalletLedger.create({
        data: {
          tenantId,
          walletId: dto.walletId,
          entryType: 'TOPUP',
          amountMinorUnits: creditAmount,
          balanceAfterMinorUnits: balanceAfter,
          referenceId: dto.referenceId,
          idempotencyKey: dto.idempotencyKey,
          reason: dto.reason || 'Guardian/Cashier wallet top-up',
          authorizedById: principal.userId,
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'canteen.wallet.topup',
        entityType: 'CanteenWalletLedger',
        entityId: ledgerEntry.id,
        details: {
          walletId: dto.walletId,
          amountMinorUnits: dto.amountMinorUnits,
          balanceAfter: Number(balanceAfter),
        },
      });

      return ledgerEntry;
    });
  }

  /**
   * Sets daily spending limits and dietary restrictions on a child's wallet.
   * Guardian IDOR protected: Guardians can modify ONLY their own child's wallet.
   */
  async updateWalletLimits(
    tenantId: string,
    walletId: string,
    dto: UpdateWalletLimitsDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const wallet = await tx.canteenWallet.findUnique({
        where: { tenantId_id: { tenantId, id: walletId } },
      });
      if (!wallet) {
        throw new NotFoundException('Canteen wallet not found');
      }

      if (principal.role === 'GUARDIAN') {
        const relation = await tx.studentGuardian.findFirst({
          where: {
            tenantId,
            studentId: wallet.studentId,
            guardian: { userId: principal.userId },
          },
        });
        if (!relation) {
          throw new ForbiddenException(
            'Access denied: You are not authorized to manage limits for this student wallet.',
          );
        }
      }

      const updated = await tx.canteenWallet.update({
        where: { tenantId_id: { tenantId, id: walletId } },
        data: {
          ...(dto.dailySpendingLimitMinorUnits !== undefined
            ? {
                dailySpendingLimitMinorUnits:
                  dto.dailySpendingLimitMinorUnits !== null
                    ? BigInt(dto.dailySpendingLimitMinorUnits)
                    : null,
              }
            : {}),
          ...(dto.offlineDailyLimitMinorUnits !== undefined
            ? { offlineDailyLimitMinorUnits: BigInt(dto.offlineDailyLimitMinorUnits) }
            : {}),
          ...(dto.restrictedItemCategories !== undefined
            ? {
                restrictedItemCategories:
                  dto.restrictedItemCategories as unknown as Prisma.InputJsonValue,
              }
            : {}),
          ...(dto.restrictedAllergens !== undefined
            ? { restrictedAllergens: dto.restrictedAllergens as unknown as Prisma.InputJsonValue }
            : {}),
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'canteen.wallet.limits_updated',
        entityType: 'CanteenWallet',
        entityId: walletId,
        details: dto as unknown as Record<string, unknown>,
      });

      return updated;
    });
  }

  /**
   * Derives current wallet balance and daily limits from append-only ledger entries.
   */
  async getWalletSummary(
    tenantId: string,
    walletId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<WalletBalanceSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const wallet = await tx.canteenWallet.findUnique({
        where: { tenantId_id: { tenantId, id: walletId } },
        include: { student: true },
      });
      if (!wallet) {
        throw new NotFoundException('Canteen wallet not found');
      }

      if (principal.role === 'GUARDIAN') {
        const relation = await tx.studentGuardian.findFirst({
          where: {
            tenantId,
            studentId: wallet.studentId,
            guardian: { userId: principal.userId },
          },
        });
        if (!relation) {
          throw new ForbiddenException(
            'Access denied: You are not authorized to view this wallet.',
          );
        }
      }

      // 1. Balance derived STRICTLY from summing ledger
      const ledgerSum = await tx.canteenWalletLedger.aggregate({
        where: { tenantId, walletId },
        _sum: { amountMinorUnits: true },
      });
      const currentBalance = ledgerSum._sum.amountMinorUnits ?? 0n;

      // 2. Spending today (sum of negative purchases today)
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      const purchasesToday = await tx.canteenWalletLedger.aggregate({
        where: {
          tenantId,
          walletId,
          entryType: 'PURCHASE',
          createdAt: { gte: startOfDay },
        },
        _sum: { amountMinorUnits: true },
      });

      const todaySpent = -(purchasesToday._sum.amountMinorUnits ?? 0n);

      let remainingDailyLimit: bigint | null = null;
      if (wallet.dailySpendingLimitMinorUnits !== null) {
        const remaining = wallet.dailySpendingLimitMinorUnits - todaySpent;
        remainingDailyLimit = remaining > 0n ? remaining : 0n;
      }

      const restrictedCategories = (wallet.restrictedItemCategories as string[]) ?? [];
      const restrictedAllergens = (wallet.restrictedAllergens as string[]) ?? [];

      return {
        walletId: wallet.id,
        studentId: wallet.studentId,
        studentName: wallet.student.nameBn || wallet.student.nameEn,
        status: wallet.status,
        currentBalanceMinorUnits: currentBalance,
        dailySpendingLimitMinorUnits: wallet.dailySpendingLimitMinorUnits,
        todaySpentMinorUnits: todaySpent,
        remainingDailyLimitMinorUnits: remainingDailyLimit,
        restrictedItemCategories: restrictedCategories,
        restrictedAllergens: restrictedAllergens,
      };
    });
  }

  async getWalletByStudent(tenantId: string, studentId: string, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const wallet = await tx.canteenWallet.findUnique({
        where: { tenantId_studentId: { tenantId, studentId } },
      });
      if (!wallet) {
        throw new NotFoundException('Canteen wallet not found for this student');
      }
      return this.getWalletSummary(tenantId, wallet.id, principal);
    });
  }
}
