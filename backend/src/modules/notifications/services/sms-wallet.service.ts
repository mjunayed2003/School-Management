import { BadRequestException, ConflictException, Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  SmsLedgerEntryType,
  WalletLedgerItem,
  WalletSummary,
} from '../notifications.types.js';

export class InsufficientWalletBalanceException extends BadRequestException {
  constructor(message: string) {
    super(message);
    this.name = 'InsufficientWalletBalanceException';
  }
}

@Injectable()
export class SmsWalletService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Retrieves or auto-initializes the SMS prepaid wallet for a tenant.
   */
  async getOrCreateWallet(
    tenantId: string,
    txClient?: Prisma.TransactionClient,
  ): Promise<WalletSummary> {
    const runner = async (tx: Prisma.TransactionClient) => {
      let wallet = await tx.smsWallet.findUnique({
        where: { tenantId },
      });

      if (!wallet) {
        wallet = await tx.smsWallet.create({
          data: {
            tenantId,
            balance: 0n,
            currency: 'BDT',
            lowBalanceThreshold: 1000n, // 10.00 BDT
          },
        });
      }

      return {
        walletId: wallet.id,
        tenantId: wallet.tenantId,
        balancePoisha: Number(wallet.balance),
        currency: wallet.currency,
        lowBalanceThresholdPoisha: Number(wallet.lowBalanceThreshold),
        isAutoTopupEnabled: wallet.isAutoTopupEnabled,
      };
    };

    if (txClient) {
      return runner(txClient);
    }
    return this.tenantDb.run(tenantId, runner);
  }

  /**
   * Atomically deduces credit from the tenant's wallet.
   * Uses a single atomic decrement with a balance check (balance >= amount).
   * Idempotency key ensures retried queue operations NEVER double-charge.
   */
  async deductCredit(
    tenantId: string,
    amountPoisha: number,
    options: {
      idempotencyKey: string;
      referenceId?: string;
      description: string;
      metadata?: Record<string, unknown>;
    },
    txClient?: Prisma.TransactionClient,
  ): Promise<{ balanceAfterPoisha: number; alreadyDebited: boolean }> {
    if (amountPoisha < 0) {
      throw new BadRequestException('Deduction amount cannot be negative');
    }

    // Zero-cost operations (e.g. promotional free segments) do not alter balance
    if (amountPoisha === 0) {
      const summary = await this.getOrCreateWallet(tenantId, txClient);
      return { balanceAfterPoisha: summary.balancePoisha, alreadyDebited: false };
    }

    const runner = async (tx: Prisma.TransactionClient) => {
      // 1. Idempotency Check: if this idempotency key was already debited, do not double-debit!
      const existingLedger = await tx.smsWalletLedger.findFirst({
        where: {
          tenantId,
          idempotencyKey: options.idempotencyKey,
        },
      });

      if (existingLedger) {
        return {
          balanceAfterPoisha: Number(existingLedger.balanceAfter),
          alreadyDebited: true,
        };
      }

      // 2. Ensure wallet exists
      const walletSummary = await this.getOrCreateWallet(tenantId, tx);
      const amountBigInt = BigInt(amountPoisha);

      // 3. Single-statement atomic deduction with non-negative balance guard
      const updatedCount = await tx.smsWallet.updateMany({
        where: {
          tenantId,
          id: walletSummary.walletId,
          balance: { gte: amountBigInt },
        },
        data: {
          balance: { decrement: amountBigInt },
        },
      });

      if (updatedCount.count === 0) {
        // Fetch current balance to provide clear actionable message
        const currentWallet = await tx.smsWallet.findUnique({
          where: { tenantId },
          select: { balance: true },
        });
        const currentBalance = currentWallet ? Number(currentWallet.balance) : 0;
        throw new InsufficientWalletBalanceException(
          `Insufficient SMS wallet balance. Current balance is ${currentBalance} poisha, but this message requires ${amountPoisha} poisha. Please top up your wallet.`,
        );
      }

      // 4. Retrieve updated balance for append-only audit ledger
      const refreshedWallet = await tx.smsWallet.findUniqueOrThrow({
        where: { tenantId },
      });
      const balanceAfter = refreshedWallet.balance;

      // 5. Write to append-only ledger
      await tx.smsWalletLedger.create({
        data: {
          tenantId,
          walletId: walletSummary.walletId,
          amount: -amountBigInt,
          balanceAfter,
          type: 'DEBIT',
          idempotencyKey: options.idempotencyKey,
          referenceType: 'NOTIFICATION',
          referenceId: options.referenceId ?? null,
          description: options.description,
          metadata: options.metadata ? (options.metadata as Prisma.InputJsonValue) : {},
        },
      });

      return {
        balanceAfterPoisha: Number(balanceAfter),
        alreadyDebited: false,
      };
    };

    if (txClient) {
      return runner(txClient);
    }
    return this.tenantDb.run(tenantId, runner);
  }

  /**
   * Adds funds (prepaid top-up) to a tenant's SMS wallet.
   * Written to append-only ledger and audited.
   */
  async topupWallet(
    tenantId: string,
    amountPoisha: number,
    options: {
      idempotencyKey: string;
      referenceType?: string;
      referenceId?: string;
      description: string;
      principal?: AuthenticatedPrincipal;
    },
    txClient?: Prisma.TransactionClient,
  ): Promise<WalletSummary> {
    if (amountPoisha <= 0) {
      throw new BadRequestException('Top-up amount must be a positive integer in poisha');
    }

    const runner = async (tx: Prisma.TransactionClient) => {
      // 1. Check idempotency
      const existing = await tx.smsWalletLedger.findFirst({
        where: { tenantId, idempotencyKey: options.idempotencyKey },
      });
      if (existing) {
        throw new ConflictException(
          `Top-up with idempotency key '${options.idempotencyKey}' has already been processed`,
        );
      }

      const wallet = await this.getOrCreateWallet(tenantId, tx);
      const amountBigInt = BigInt(amountPoisha);

      // 2. Atomic increment
      await tx.smsWallet.update({
        where: { tenantId_id: { tenantId, id: wallet.walletId } },
        data: {
          balance: { increment: amountBigInt },
        },
      });

      const updated = await tx.smsWallet.findUniqueOrThrow({
        where: { tenantId },
      });

      // 3. Append to wallet ledger
      await tx.smsWalletLedger.create({
        data: {
          tenantId,
          walletId: wallet.walletId,
          amount: amountBigInt,
          balanceAfter: updated.balance,
          type: 'TOPUP',
          idempotencyKey: options.idempotencyKey,
          referenceType: options.referenceType ?? 'MANUAL_TOPUP',
          referenceId: options.referenceId ?? null,
          description: options.description,
        },
      });

      // 4. Audit record
      await this.auditService.record(tx, {
        tenantId,
        action: 'SMS_WALLET_TOPUP',
        entityType: 'SmsWallet',
        entityId: wallet.walletId,
        userId: options.principal?.userId ?? 'system',
        actorRole: options.principal?.role ?? 'SYSTEM',
        newValues: {
          topupAmountPoisha: amountPoisha,
          newBalancePoisha: Number(updated.balance),
          referenceId: options.referenceId,
        },
      });

      return {
        walletId: updated.id,
        tenantId: updated.tenantId,
        balancePoisha: Number(updated.balance),
        currency: updated.currency,
        lowBalanceThresholdPoisha: Number(updated.lowBalanceThreshold),
        isAutoTopupEnabled: updated.isAutoTopupEnabled,
      };
    };

    if (txClient) {
      return runner(txClient);
    }
    return this.tenantDb.run(tenantId, runner);
  }

  /**
   * Refunds a failed or undelivered SMS back to the wallet.
   */
  async refundCredit(
    tenantId: string,
    amountPoisha: number,
    options: {
      idempotencyKey: string;
      referenceId: string;
      reason: string;
    },
    txClient?: Prisma.TransactionClient,
  ): Promise<number> {
    if (amountPoisha <= 0) return 0;

    const runner = async (tx: Prisma.TransactionClient) => {
      // Check idempotency of refund
      const existing = await tx.smsWalletLedger.findFirst({
        where: { tenantId, idempotencyKey: options.idempotencyKey },
      });
      if (existing) {
        return Number(existing.balanceAfter);
      }

      const wallet = await this.getOrCreateWallet(tenantId, tx);
      const amountBigInt = BigInt(amountPoisha);

      await tx.smsWallet.update({
        where: { tenantId_id: { tenantId, id: wallet.walletId } },
        data: { balance: { increment: amountBigInt } },
      });

      const updated = await tx.smsWallet.findUniqueOrThrow({
        where: { tenantId },
      });

      await tx.smsWalletLedger.create({
        data: {
          tenantId,
          walletId: wallet.walletId,
          amount: amountBigInt,
          balanceAfter: updated.balance,
          type: 'REFUND',
          idempotencyKey: options.idempotencyKey,
          referenceType: 'NOTIFICATION',
          referenceId: options.referenceId,
          description: `Refund: ${options.reason}`,
        },
      });

      return Number(updated.balance);
    };

    if (txClient) {
      return runner(txClient);
    }
    return this.tenantDb.run(tenantId, runner);
  }

  /**
   * Retrieves paginated ledger transaction history for a tenant.
   */
  async getLedgerHistory(
    tenantId: string,
    pagination: { page?: number; limit?: number } = {},
  ): Promise<{ data: WalletLedgerItem[]; total: number }> {
    const page = Math.max(1, pagination.page ?? 1);
    const limit = Math.min(100, Math.max(1, pagination.limit ?? 20));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const [entries, total] = await Promise.all([
        tx.smsWalletLedger.findMany({
          where: { tenantId },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        tx.smsWalletLedger.count({ where: { tenantId } }),
      ]);

      return {
        data: entries.map((e) => ({
          id: e.id,
          amountPoisha: Number(e.amount),
          balanceAfterPoisha: Number(e.balanceAfter),
          type: e.type as SmsLedgerEntryType,
          description: e.description,
          idempotencyKey: e.idempotencyKey,
          referenceType: e.referenceType,
          referenceId: e.referenceId,
          createdAt: e.createdAt.toISOString(),
        })),
        total,
      };
    });
  }
}
