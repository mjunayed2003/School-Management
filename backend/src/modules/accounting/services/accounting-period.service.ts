import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  CreateFiscalYearPeriodsDto,
  CloseAccountingPeriodDto,
  ReopenAccountingPeriodDto,
  RolloverFiscalYearDto,
} from '../dto/period.dto.js';
import type { AccountingPeriodSummary } from '../accounting.types.js';
import { AccountType, JournalStatus, VoucherType, AccountingSourceModule } from '@prisma/client';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

@Injectable()
export class AccountingPeriodService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Initializes 12 monthly accounting periods for a fiscal year.
   */
  async createFiscalYearPeriods(
    tenantId: string,
    dto: CreateFiscalYearPeriodsDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{ count: number; periods: AccountingPeriodSummary[] }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.accountingPeriod.findMany({
        where: { tenantId, fiscalYear: dto.fiscalYear },
      });
      if (existing.length > 0) {
        throw new BadRequestException(
          `Accounting periods for fiscal year ${dto.fiscalYear} already exist`,
        );
      }

      const created: any[] = [];
      const startMonth = dto.startMonth ?? 7; // Default July (Month 7, 0-indexed is 6)

      for (let i = 0; i < 12; i++) {
        const periodNumber = i + 1;
        const currentMonthZeroIndexed = (startMonth - 1 + i) % 12;
        const calendarYear =
          startMonth - 1 + i >= 12 ? dto.fiscalYear + 1 : dto.fiscalYear;

        const monthName = MONTH_NAMES[currentMonthZeroIndexed];
        const periodName = `${monthName} ${calendarYear} (FY${dto.fiscalYear}-P${periodNumber})`;

        const startDate = new Date(Date.UTC(calendarYear, currentMonthZeroIndexed, 1));
        const endDate = new Date(Date.UTC(calendarYear, currentMonthZeroIndexed + 1, 0));

        const p = await tx.accountingPeriod.create({
          data: {
            tenantId,
            fiscalYear: dto.fiscalYear,
            periodNumber,
            name: periodName,
            startDate,
            endDate,
            isClosed: false,
            isLocked: false,
          },
        });
        created.push(p);
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ACCOUNTING_PERIODS_CREATED',
        entityType: 'AccountingPeriod',
        entityId: `FY-${dto.fiscalYear}`,
        newValues: { fiscalYear: dto.fiscalYear, periodCount: created.length },
      });

      return {
        count: created.length,
        periods: created.map(this.mapToSummary),
      };
    });
  }

  /**
   * Closes an accounting period after verifying all preceding periods are closed.
   */
  async closePeriod(
    tenantId: string,
    dto: CloseAccountingPeriodDto,
    principal: AuthenticatedPrincipal,
  ): Promise<AccountingPeriodSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const period = await tx.accountingPeriod.findFirst({
        where: { tenantId, id: dto.periodId },
      });
      if (!period) {
        throw new NotFoundException('Accounting period not found');
      }

      if (period.isClosed) {
        throw new BadRequestException(`Period '${period.name}' is already closed`);
      }

      // Preceding period check: cannot close period N if period N-1 is still open
      if (period.periodNumber > 1) {
        const previousPeriod = await tx.accountingPeriod.findFirst({
          where: {
            tenantId,
            fiscalYear: period.fiscalYear,
            periodNumber: period.periodNumber - 1,
          },
        });
        if (previousPeriod && !previousPeriod.isClosed) {
          throw new BadRequestException(
            `Cannot close period '${period.name}'. Preceding period '${previousPeriod.name}' must be closed first.`,
          );
        }
      }

      const updated = await tx.accountingPeriod.update({
        where: { id: period.id },
        data: {
          isClosed: true,
          closedAt: new Date(),
          closedById: principal.userId,
          isLocked: true,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ACCOUNTING_PERIOD_CLOSED',
        entityType: 'AccountingPeriod',
        entityId: period.id,
        oldValues: { isClosed: false },
        newValues: { isClosed: true, closedAt: updated.closedAt?.toISOString() },
      });

      return this.mapToSummary(updated);
    });
  }

  /**
   * Reopens a closed accounting period with business reason and audit logging.
   */
  async reopenPeriod(
    tenantId: string,
    dto: ReopenAccountingPeriodDto,
    principal: AuthenticatedPrincipal,
  ): Promise<AccountingPeriodSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const period = await tx.accountingPeriod.findFirst({
        where: { tenantId, id: dto.periodId },
      });
      if (!period) {
        throw new NotFoundException('Accounting period not found');
      }

      if (!period.isClosed) {
        throw new BadRequestException(`Period '${period.name}' is not closed`);
      }

      const updated = await tx.accountingPeriod.update({
        where: { id: period.id },
        data: {
          isClosed: false,
          closedAt: null,
          closedById: null,
          isLocked: false,
        },
      });

      // Log to period_reopen_logs
      await tx.periodReopenLog.create({
        data: {
          tenantId,
          periodId: period.id,
          reopenedById: principal.userId,
          reopenReason: dto.reopenReason,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ACCOUNTING_PERIOD_REOPENED',
        entityType: 'AccountingPeriod',
        entityId: period.id,
        oldValues: { isClosed: true },
        newValues: { isClosed: false, reopenReason: dto.reopenReason },
      });

      return this.mapToSummary(updated);
    });
  }

  /**
   * Fiscal year rollover: rolls forward ending balances of Asset, Liability and Equity accounts,
   * closes net income into Retained Earnings, and posts opening balance entry into next fiscal year.
   */
  async rolloverFiscalYear(
    tenantId: string,
    dto: RolloverFiscalYearDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{ message: string; openingVoucherNumber: string }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify all periods in fromFiscalYear are closed
      const openPeriods = await tx.accountingPeriod.findMany({
        where: { tenantId, fiscalYear: dto.fromFiscalYear, isClosed: false },
      });
      if (openPeriods.length > 0) {
        throw new BadRequestException(
          `Cannot rollover fiscal year ${dto.fromFiscalYear}. There are ${openPeriods.length} open period(s) that must be closed first.`,
        );
      }

      // 2. Find period 1 in toFiscalYear
      const targetPeriod = await tx.accountingPeriod.findFirst({
        where: { tenantId, fiscalYear: dto.toFiscalYear, periodNumber: 1 },
      });
      if (!targetPeriod) {
        throw new BadRequestException(
          `Period 1 for target fiscal year ${dto.toFiscalYear} does not exist. Initialize target periods first.`,
        );
      }

      // 3. Calculate balances per account
      const allAccounts = await tx.accountChart.findMany({
        where: { tenantId, isActive: true, isHeader: false },
      });

      const journalLines = await tx.journalEntryLine.findMany({
        where: {
          tenantId,
          journalEntry: {
            status: JournalStatus.POSTED,
            period: { fiscalYear: dto.fromFiscalYear },
          },
        },
        include: {
          account: true,
        },
      });

      // Sum debits and credits per account
      const accountBalances = new Map<string, { debit: bigint; credit: bigint; account: any }>();
      for (const line of journalLines) {
        let entry = accountBalances.get(line.accountId);
        if (!entry) {
          entry = { debit: 0n, credit: 0n, account: line.account };
          accountBalances.set(line.accountId, entry);
        }
        entry.debit += line.debitMinorUnits;
        entry.credit += line.creditMinorUnits;
      }

      // Find or identify Retained Earnings account
      let retainedEarningsAcc = allAccounts.find(
        (a) => a.code === '3020' || a.category.toLowerCase().includes('retained'),
      );
      if (!retainedEarningsAcc) {
        retainedEarningsAcc = allAccounts.find((a) => a.type === AccountType.EQUITY);
      }
      if (!retainedEarningsAcc) {
        throw new BadRequestException('No Retained Earnings or Equity account found to close net income');
      }

      // Compute Net Income = Total Revenue - Total Expense
      let totalRevenue = 0n;
      let totalExpense = 0n;

      for (const [_, b] of accountBalances) {
        if (b.account.type === AccountType.INCOME) {
          totalRevenue += (b.credit - b.debit);
        } else if (b.account.type === AccountType.EXPENSE) {
          totalExpense += (b.debit - b.credit);
        }
      }

      const netIncome = totalRevenue - totalExpense;

      // Prepare opening balance lines for ASSET, LIABILITY, EQUITY
      const openingLines: Array<{
        accountId: string;
        debitMinorUnits: bigint;
        creditMinorUnits: bigint;
        description: string;
      }> = [];

      let totalOpeningDebit = 0n;
      let totalOpeningCredit = 0n;

      for (const [accountId, b] of accountBalances) {
        if (b.account.type === AccountType.ASSET) {
          const netDebit = b.debit - b.credit;
          if (netDebit > 0n) {
            openingLines.push({
              accountId,
              debitMinorUnits: netDebit,
              creditMinorUnits: 0n,
              description: `Opening balance from FY${dto.fromFiscalYear}`,
            });
            totalOpeningDebit += netDebit;
          } else if (netDebit < 0n) {
            openingLines.push({
              accountId,
              debitMinorUnits: 0n,
              creditMinorUnits: -netDebit,
              description: `Opening balance from FY${dto.fromFiscalYear}`,
            });
            totalOpeningCredit += (-netDebit);
          }
        } else if (
          b.account.type === AccountType.LIABILITY ||
          b.account.type === AccountType.EQUITY
        ) {
          let netCredit = b.credit - b.debit;
          // If this is the retained earnings account, also add net income
          if (accountId === retainedEarningsAcc.id) {
            netCredit += netIncome;
          }
          if (netCredit > 0n) {
            openingLines.push({
              accountId,
              debitMinorUnits: 0n,
              creditMinorUnits: netCredit,
              description: `Opening balance from FY${dto.fromFiscalYear}`,
            });
            totalOpeningCredit += netCredit;
          } else if (netCredit < 0n) {
            openingLines.push({
              accountId,
              debitMinorUnits: -netCredit,
              creditMinorUnits: 0n,
              description: `Opening balance from FY${dto.fromFiscalYear}`,
            });
            totalOpeningDebit += (-netCredit);
          }
        }
      }

      // If retained earnings account had no prior balance but there is net income
      if (!accountBalances.has(retainedEarningsAcc.id) && netIncome !== 0n) {
        if (netIncome > 0n) {
          openingLines.push({
            accountId: retainedEarningsAcc.id,
            debitMinorUnits: 0n,
            creditMinorUnits: netIncome,
            description: `FY${dto.fromFiscalYear} Net Income Rollover`,
          });
          totalOpeningCredit += netIncome;
        } else {
          openingLines.push({
            accountId: retainedEarningsAcc.id,
            debitMinorUnits: -netIncome,
            creditMinorUnits: 0n,
            description: `FY${dto.fromFiscalYear} Net Loss Rollover`,
          });
          totalOpeningDebit += (-netIncome);
        }
      }

      // If no transactions in fromFiscalYear, return success
      if (openingLines.length === 0) {
        return {
          message: `Fiscal year ${dto.fromFiscalYear} rolled over with 0 balance.`,
          openingVoucherNumber: 'N/A',
        };
      }

      if (totalOpeningDebit !== totalOpeningCredit) {
        throw new BadRequestException(
          `Rollover balance mismatch: Debits (${totalOpeningDebit}) != Credits (${totalOpeningCredit})`,
        );
      }

      // Create opening journal entry
      const counter = await tx.voucherCounter.upsert({
        where: {
          tenantId_voucherType_fiscalYear: {
            tenantId,
            voucherType: VoucherType.JOURNAL,
            fiscalYear: dto.toFiscalYear,
          },
        },
        update: { lastNumber: { increment: 1 } },
        create: {
          tenantId,
          voucherType: VoucherType.JOURNAL,
          fiscalYear: dto.toFiscalYear,
          lastNumber: 1,
        },
      });

      const voucherNumber = `VCH-${dto.toFiscalYear}-JRN-${String(counter.lastNumber).padStart(5, '0')}`;

      const entry = await tx.journalEntry.create({
        data: {
          tenantId,
          voucherNumber,
          voucherType: VoucherType.JOURNAL,
          entryDate: targetPeriod.startDate,
          description: `Opening balances rolled forward from FY${dto.fromFiscalYear}`,
          status: JournalStatus.POSTED,
          totalDebitMinorUnits: totalOpeningDebit,
          totalCreditMinorUnits: totalOpeningCredit,
          periodId: targetPeriod.id,
          sourceModule: AccountingSourceModule.MANUAL,
          sourceReference: `ROLLOVER-FY${dto.fromFiscalYear}`,
          isAutoPosted: true,
          createdById: principal.userId,
          approvedById: principal.userId,
          postedAt: new Date(),
        },
      });

      for (let i = 0; i < openingLines.length; i++) {
        const l = openingLines[i];
        if (!l) continue;
        await tx.journalEntryLine.create({
          data: {
            tenantId,
            journalEntryId: entry.id,
            accountId: l.accountId,
            debitMinorUnits: l.debitMinorUnits,
            creditMinorUnits: l.creditMinorUnits,
            description: l.description,
            lineNumber: i + 1,
          },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'FISCAL_YEAR_ROLLOVER',
        entityType: 'AccountingPeriod',
        entityId: `FY${dto.fromFiscalYear}->FY${dto.toFiscalYear}`,
        newValues: {
          fromFiscalYear: dto.fromFiscalYear,
          toFiscalYear: dto.toFiscalYear,
          openingVoucherNumber: voucherNumber,
          netIncome: netIncome.toString(),
        },
      });

      return {
        message: `Fiscal year ${dto.fromFiscalYear} rolled over successfully into FY${dto.toFiscalYear}`,
        openingVoucherNumber: voucherNumber,
      };
    });
  }

  async listPeriods(
    tenantId: string,
    fiscalYear?: number,
  ): Promise<AccountingPeriodSummary[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const items = await tx.accountingPeriod.findMany({
        where: {
          tenantId,
          ...(fiscalYear ? { fiscalYear } : {}),
        },
        orderBy: [{ fiscalYear: 'asc' }, { periodNumber: 'asc' }],
      });
      return items.map(this.mapToSummary);
    });
  }

  private mapToSummary(p: any): AccountingPeriodSummary {
    return {
      id: p.id,
      tenantId: p.tenantId,
      fiscalYear: p.fiscalYear,
      periodNumber: p.periodNumber,
      name: p.name,
      startDate: p.startDate.toISOString().split('T')[0],
      endDate: p.endDate.toISOString().split('T')[0],
      isClosed: p.isClosed,
      closedAt: p.closedAt?.toISOString() ?? null,
      closedById: p.closedById ?? null,
      isLocked: p.isLocked,
    };
  }
}
