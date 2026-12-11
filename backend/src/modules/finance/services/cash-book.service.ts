import { ConflictException, Inject, Injectable, Logger } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { CloseCashBookDto, CashBookClosingResponse } from '../finance.types.js';

@Injectable()
export class CashBookService {
  private readonly logger = new Logger(CashBookService.name);

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  private normalizeDate(date: Date | string): Date {
    const str = typeof date === 'string' ? date.split('T')[0]! : date.toISOString().split('T')[0]!;
    return new Date(`${str}T00:00:00.000Z`);
  }

  private normalizeDateStr(date: Date | string): string {
    if (typeof date === 'string') {
      return date.split('T')[0]!;
    }
    return date.toISOString().split('T')[0]!;
  }

  /**
   * Asserts that the cash book for a specific date and accountant has not been closed and locked.
   * Throws ConflictException if closed.
   */
  async assertDayNotClosed(
    tenantId: string,
    accountantId: string,
    date: Date | string,
  ): Promise<void> {
    const targetDate = this.normalizeDate(date);
    const dateStr = this.normalizeDateStr(date);

    await this.tenantDb.run(tenantId, async (tx) => {
      const closing = await tx.cashBookClosing.findUnique({
        where: {
          tenantId_accountantId_date: {
            tenantId,
            accountantId,
            date: targetDate,
          },
        },
      });

      if (closing && closing.isClosed) {
        throw new ConflictException(
          `Cash book for accountant ${accountantId} on date ${dateStr} is closed and locked. No further transactions or edits are permitted.`,
        );
      }
    });
  }

  /**
   * Closes and locks the daily cash book for an accountant on a specific date.
   */
  async closeCashBook(
    tenantId: string,
    dto: CloseCashBookDto,
    principal: AuthenticatedPrincipal,
  ): Promise<CashBookClosingResponse> {
    const targetDate = this.normalizeDate(dto.closingDate);
    const dateStr = this.normalizeDateStr(dto.closingDate);
    const targetAccountantId = dto.accountantId || principal.userId;

    return this.tenantDb.run(tenantId, async (tx) => {
      // Check if already closed
      const existing = await tx.cashBookClosing.findUnique({
        where: {
          tenantId_accountantId_date: {
            tenantId,
            accountantId: targetAccountantId,
            date: targetDate,
          },
        },
      });

      if (existing && existing.isClosed) {
        throw new ConflictException(`Cash book for ${dateStr} is already closed and locked.`);
      }

      // Determine start and end of day in UTC
      const startOfDay = new Date(`${dateStr}T00:00:00.000Z`);
      const endOfDay = new Date(`${dateStr}T23:59:59.999Z`);

      // Fetch all successful collections on that day by this accountant
      const payments = await tx.payment.findMany({
        where: {
          tenantId,
          receivedById: targetAccountantId,
          status: 'COMPLETED',
          paidAt: {
            gte: startOfDay,
            lte: endOfDay,
          },
        },
      });

      let totalCash = 0n;
      let totalBank = 0n;
      let totalDigital = 0n;
      let totalCollected = 0n;

      for (const p of payments) {
        const amt = p.amount;
        totalCollected += amt;
        switch (p.paymentMethod) {
          case 'CASH':
            totalCash += amt;
            break;
          case 'BANK_TRANSFER':
            totalBank += amt;
            break;
          case 'BKASH_MANUAL':
          case 'NAGAD_MANUAL':
          case 'CARD':
          case 'OTHER':
          default:
            totalDigital += amt;
            break;
        }
      }

      const closedAt = new Date();

      const closed = await tx.cashBookClosing.upsert({
        where: {
          tenantId_accountantId_date: {
            tenantId,
            accountantId: targetAccountantId,
            date: targetDate,
          },
        },
        update: {
          isClosed: true,
          closedAt,
          closedById: principal.userId,
          totalCash,
          totalBank,
          totalDigital,
          totalCollected,
          transactionCount: payments.length,
          notes: dto.notes ?? null,
        },
        create: {
          tenantId,
          accountantId: targetAccountantId,
          date: targetDate,
          isClosed: true,
          closedAt,
          closedById: principal.userId,
          totalCash,
          totalBank,
          totalDigital,
          totalCollected,
          transactionCount: payments.length,
          notes: dto.notes ?? null,
        },
      });

      // Write immutable audit log
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'CASH_BOOK_CLOSED',
        entityType: 'CashBookClosing',
        entityId: closed.id,
        newValues: {
          closingDate: dateStr,
          targetAccountantId,
          totalCollectedPoisha: totalCollected.toString(),
          transactionCount: String(payments.length),
        },
      });

      return {
        id: closed.id,
        accountantId: closed.accountantId,
        closingDate: dateStr,
        isClosed: closed.isClosed,
        closedAt: closed.closedAt.toISOString(),
        auditedById: closed.closedById,
        totalCashPoisha: closed.totalCash.toString(),
        totalBankPoisha: closed.totalBank.toString(),
        totalDigitalPoisha: closed.totalDigital.toString(),
        totalCollectedPoisha: closed.totalCollected.toString(),
        transactionCount: closed.transactionCount,
        notes: closed.notes,
        createdAt: closed.closedAt.toISOString(),
      };
    });
  }

  /**
   * Retrieves daily cash book status and summary.
   */
  async getDailySummary(
    tenantId: string,
    date: Date | string,
    accountantId?: string,
  ): Promise<CashBookClosingResponse | null> {
    const targetDate = this.normalizeDate(date);
    const dateStr = this.normalizeDateStr(date);

    return this.tenantDb.run(tenantId, async (tx) => {
      if (accountantId) {
        const closing = await tx.cashBookClosing.findUnique({
          where: {
            tenantId_accountantId_date: {
              tenantId,
              accountantId,
              date: targetDate,
            },
          },
        });

        if (!closing) return null;

        return {
          id: closing.id,
          accountantId: closing.accountantId,
          closingDate: dateStr,
          isClosed: closing.isClosed,
          closedAt: closing.closedAt.toISOString(),
          auditedById: closing.closedById,
          totalCashPoisha: closing.totalCash.toString(),
          totalBankPoisha: closing.totalBank.toString(),
          totalDigitalPoisha: closing.totalDigital.toString(),
          totalCollectedPoisha: closing.totalCollected.toString(),
          transactionCount: closing.transactionCount,
          notes: closing.notes,
          createdAt: closing.closedAt.toISOString(),
        };
      }

      // Return first or combined
      const closings = await tx.cashBookClosing.findMany({
        where: {
          tenantId,
          date: targetDate,
        },
      });

      if (closings.length === 0) return null;

      const first = closings[0]!;
      return {
        id: first.id,
        accountantId: first.accountantId,
        closingDate: dateStr,
        isClosed: first.isClosed,
        closedAt: first.closedAt.toISOString(),
        auditedById: first.closedById,
        totalCashPoisha: first.totalCash.toString(),
        totalBankPoisha: first.totalBank.toString(),
        totalDigitalPoisha: first.totalDigital.toString(),
        totalCollectedPoisha: first.totalCollected.toString(),
        transactionCount: first.transactionCount,
        notes: first.notes,
        createdAt: first.closedAt.toISOString(),
      };
    });
  }
}
