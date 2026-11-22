import { Inject, Injectable } from '@nestjs/common';
import type { PlatformLedgerEntryType, Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';

export interface RecordLedgerEntryParams {
  tenantId: string;
  invoiceId?: string;
  paymentId?: string;
  entryType: PlatformLedgerEntryType;
  debitPoisha?: number;
  creditPoisha?: number;
  reason: string;
  makerUserId: string;
  checkerUserId?: string;
}

@Injectable()
export class BillingLedgerService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Appends an immutable entry to the platform billing ledger.
   * Calculates the authoritative running balance.
   */
  async recordEntry(
    tx: Prisma.TransactionClient,
    params: RecordLedgerEntryParams,
  ) {
    const debit = Math.max(0, Math.floor(params.debitPoisha ?? 0));
    const credit = Math.max(0, Math.floor(params.creditPoisha ?? 0));

    // Get previous balance
    const latestEntry = await tx.platformBillingLedger.findFirst({
      where: { tenantId: params.tenantId },
      orderBy: { createdAt: 'desc' },
      select: { balanceAfterPoisha: true },
    });

    const previousBalance = latestEntry?.balanceAfterPoisha ?? 0;
    // In accounting: Invoices (receivables) increase debit balance; payments/credits decrease it.
    const balanceAfterPoisha = previousBalance + debit - credit;

    return tx.platformBillingLedger.create({
      data: {
        tenantId: params.tenantId,
        invoiceId: params.invoiceId ?? null,
        paymentId: params.paymentId ?? null,
        entryType: params.entryType,
        debitPoisha: debit,
        creditPoisha: credit,
        balanceAfterPoisha,
        reason: params.reason,
        makerUserId: params.makerUserId,
        checkerUserId: params.checkerUserId ?? null,
      },
    });
  }

  /**
   * Retrieves the current balance for a tenant in integer minor units (poisha).
   */
  async getTenantBalance(tenantId: string): Promise<number> {
    return this.tenantDb.runPlatform(
      { reason: 'Check tenant outstanding ledger balance', actorId: 'system' },
      async (tx) => {
        const latest = await tx.platformBillingLedger.findFirst({
          where: { tenantId },
          orderBy: { createdAt: 'desc' },
          select: { balanceAfterPoisha: true },
        });
        return latest?.balanceAfterPoisha ?? 0;
      },
    );
  }

  /**
   * Lists billing ledger entries for audit and statement generation.
   */
  async listLedgerEntries(tenantId: string, limit = 50) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.platformBillingLedger.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        take: limit,
      });
    });
  }
}
