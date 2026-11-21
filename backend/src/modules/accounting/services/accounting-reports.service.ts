import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AccountType, JournalStatus } from '@prisma/client';
import type {
  TrialBalanceQueryDto,
  IncomeStatementQueryDto,
  BalanceSheetQueryDto,
  AccountLedgerQueryDto,
  CashBookQueryDto,
} from '../dto/reports.dto.js';
import type {
  TrialBalanceReport,
  IncomeStatementReport,
  BalanceSheetReport,
  AccountLedgerReport,
  CashBookEntry,
} from '../accounting.types.js';

export function escapeCsvCell(val: any): string {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  const dangerousPrefixes = ['=', '+', '-', '@', '\t', '\r'];
  if (dangerousPrefixes.some((p) => str.startsWith(p))) {
    str = `'${str}`;
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

@Injectable()
export class AccountingReportsService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Generates Trial Balance: sums debits and credits per account, asserting zero-sum tie out.
   */
  async getTrialBalance(
    tenantId: string,
    query: TrialBalanceQueryDto,
  ): Promise<TrialBalanceReport> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const accounts = await tx.accountChart.findMany({
        where: { tenantId, isActive: true },
        orderBy: { code: 'asc' },
      });

      const where: any = {
        tenantId,
        journalEntry: {
          status: JournalStatus.POSTED,
          period: { fiscalYear: query.fiscalYear },
          ...(query.asOfDate ? { entryDate: { lte: new Date(query.asOfDate) } } : {}),
        },
      };

      const lines = await tx.journalEntryLine.findMany({
        where,
        select: {
          accountId: true,
          debitMinorUnits: true,
          creditMinorUnits: true,
        },
      });

      const totalsByAccount = new Map<string, { debit: bigint; credit: bigint }>();
      for (const line of lines) {
        let t = totalsByAccount.get(line.accountId);
        if (!t) {
          t = { debit: 0n, credit: 0n };
          totalsByAccount.set(line.accountId, t);
        }
        t.debit += line.debitMinorUnits;
        t.credit += line.creditMinorUnits;
      }

      let grandTotalDebit = 0n;
      let grandTotalCredit = 0n;

      const accountSummaries = accounts
        .map((acc) => {
          const t = totalsByAccount.get(acc.id) || { debit: 0n, credit: 0n };
          grandTotalDebit += t.debit;
          grandTotalCredit += t.credit;
          return {
            code: acc.code,
            name: acc.name,
            type: acc.type,
            debitMinorUnits: t.debit.toString(),
            creditMinorUnits: t.credit.toString(),
          };
        })
        .filter((acc) => acc.debitMinorUnits !== '0' || acc.creditMinorUnits !== '0');

      return {
        fiscalYear: query.fiscalYear,
        asOfDate: (query.asOfDate || new Date().toISOString().split('T')[0]) as string,
        accounts: accountSummaries,
        totalDebitMinorUnits: grandTotalDebit.toString(),
        totalCreditMinorUnits: grandTotalCredit.toString(),
        isBalanced: grandTotalDebit === grandTotalCredit,
      };
    });
  }

  /**
   * Generates Income Statement (Profit & Loss).
   */
  async getIncomeStatement(
    tenantId: string,
    query: IncomeStatementQueryDto,
  ): Promise<IncomeStatementReport> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const startDate = new Date(query.startDate);
      const endDate = new Date(query.endDate);

      const accounts = await tx.accountChart.findMany({
        where: {
          tenantId,
          type: { in: [AccountType.INCOME, AccountType.EXPENSE] },
          isActive: true,
        },
      });

      const lines = await tx.journalEntryLine.findMany({
        where: {
          tenantId,
          journalEntry: {
            status: JournalStatus.POSTED,
            entryDate: { gte: startDate, lte: endDate },
          },
          accountId: { in: accounts.map((a) => a.id) },
        },
        select: {
          accountId: true,
          debitMinorUnits: true,
          creditMinorUnits: true,
        },
      });

      const totalsByAccount = new Map<string, { debit: bigint; credit: bigint }>();
      for (const line of lines) {
        let t = totalsByAccount.get(line.accountId);
        if (!t) {
          t = { debit: 0n, credit: 0n };
          totalsByAccount.set(line.accountId, t);
        }
        t.debit += line.debitMinorUnits;
        t.credit += line.creditMinorUnits;
      }

      let operatingRevenue = 0n;
      let otherIncome = 0n;
      let academicExpenses = 0n;
      let administrativeExpenses = 0n;
      let otherExpenses = 0n;

      const breakdown: Array<{
        code: string;
        name: string;
        category: string;
        amountMinorUnits: string;
      }> = [];

      for (const acc of accounts) {
        const t = totalsByAccount.get(acc.id) || { debit: 0n, credit: 0n };
        if (acc.type === AccountType.INCOME) {
          // Income normal balance is credit
          const netIncomeAmount = t.credit - t.debit;
          if (netIncomeAmount === 0n) continue;

          if (
            acc.category.toLowerCase().includes('operating') ||
            acc.category.toLowerCase().includes('tuition')
          ) {
            operatingRevenue += netIncomeAmount;
          } else {
            otherIncome += netIncomeAmount;
          }

          breakdown.push({
            code: acc.code,
            name: acc.name,
            category: acc.category,
            amountMinorUnits: netIncomeAmount.toString(),
          });
        } else if (acc.type === AccountType.EXPENSE) {
          // Expense normal balance is debit
          const netExpenseAmount = t.debit - t.credit;
          if (netExpenseAmount === 0n) continue;

          if (
            acc.category.toLowerCase().includes('academic') ||
            acc.code.startsWith('501') ||
            acc.code.startsWith('502')
          ) {
            academicExpenses += netExpenseAmount;
          } else if (acc.category.toLowerCase().includes('admin') || acc.code.startsWith('503')) {
            administrativeExpenses += netExpenseAmount;
          } else {
            otherExpenses += netExpenseAmount;
          }

          breakdown.push({
            code: acc.code,
            name: acc.name,
            category: acc.category,
            amountMinorUnits: netExpenseAmount.toString(),
          });
        }
      }

      const totalIncome = operatingRevenue + otherIncome;
      const totalExpenses = academicExpenses + administrativeExpenses + otherExpenses;
      const netProfitLoss = totalIncome - totalExpenses;

      return {
        fiscalYear: startDate.getFullYear(),
        startDate: query.startDate,
        endDate: query.endDate,
        operatingRevenueMinorUnits: operatingRevenue.toString(),
        otherIncomeMinorUnits: otherIncome.toString(),
        totalIncomeMinorUnits: totalIncome.toString(),
        academicExpensesMinorUnits: academicExpenses.toString(),
        administrativeExpensesMinorUnits: administrativeExpenses.toString(),
        otherExpensesMinorUnits: otherExpenses.toString(),
        totalExpensesMinorUnits: totalExpenses.toString(),
        netProfitLossMinorUnits: netProfitLoss.toString(),
        breakdown,
      };
    });
  }

  /**
   * Generates Balance Sheet: asserts Assets = Liabilities + Equity + Net Income.
   */
  async getBalanceSheet(
    tenantId: string,
    query: BalanceSheetQueryDto,
  ): Promise<BalanceSheetReport> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const asOfDate = new Date(query.asOfDate);

      const accounts = await tx.accountChart.findMany({
        where: { tenantId, isActive: true },
        orderBy: { code: 'asc' },
      });

      const lines = await tx.journalEntryLine.findMany({
        where: {
          tenantId,
          journalEntry: {
            status: JournalStatus.POSTED,
            entryDate: { lte: asOfDate },
          },
        },
        select: {
          accountId: true,
          debitMinorUnits: true,
          creditMinorUnits: true,
        },
      });

      const totalsByAccount = new Map<string, { debit: bigint; credit: bigint }>();
      for (const line of lines) {
        let t = totalsByAccount.get(line.accountId);
        if (!t) {
          t = { debit: 0n, credit: 0n };
          totalsByAccount.set(line.accountId, t);
        }
        t.debit += line.debitMinorUnits;
        t.credit += line.creditMinorUnits;
      }

      let totalAssets = 0n;
      let totalLiabilities = 0n;
      let totalEquity = 0n;
      let totalIncome = 0n;
      let totalExpenses = 0n;

      const assetList: Array<{ code: string; name: string; amountMinorUnits: string }> = [];
      const liabilityList: Array<{ code: string; name: string; amountMinorUnits: string }> = [];
      const equityList: Array<{ code: string; name: string; amountMinorUnits: string }> = [];

      for (const acc of accounts) {
        const t = totalsByAccount.get(acc.id) || { debit: 0n, credit: 0n };
        if (acc.type === AccountType.ASSET) {
          const net = t.debit - t.credit;
          if (net !== 0n) {
            assetList.push({ code: acc.code, name: acc.name, amountMinorUnits: net.toString() });
            totalAssets += net;
          }
        } else if (acc.type === AccountType.LIABILITY) {
          const net = t.credit - t.debit;
          if (net !== 0n) {
            liabilityList.push({
              code: acc.code,
              name: acc.name,
              amountMinorUnits: net.toString(),
            });
            totalLiabilities += net;
          }
        } else if (acc.type === AccountType.EQUITY) {
          const net = t.credit - t.debit;
          if (net !== 0n) {
            equityList.push({ code: acc.code, name: acc.name, amountMinorUnits: net.toString() });
            totalEquity += net;
          }
        } else if (acc.type === AccountType.INCOME) {
          totalIncome += t.credit - t.debit;
        } else if (acc.type === AccountType.EXPENSE) {
          totalExpenses += t.debit - t.credit;
        }
      }

      const currentYearNetIncome = totalIncome - totalExpenses;
      const totalLiabilitiesAndEquity = totalLiabilities + totalEquity + currentYearNetIncome;

      return {
        asOfDate: query.asOfDate,
        assets: assetList,
        totalAssetsMinorUnits: totalAssets.toString(),
        liabilities: liabilityList,
        totalLiabilitiesMinorUnits: totalLiabilities.toString(),
        equity: equityList,
        currentYearNetIncomeMinorUnits: currentYearNetIncome.toString(),
        totalEquityMinorUnits: (totalEquity + currentYearNetIncome).toString(),
        totalLiabilitiesAndEquityMinorUnits: totalLiabilitiesAndEquity.toString(),
        isTiedOut: totalAssets === totalLiabilitiesAndEquity,
      };
    });
  }

  /**
   * Generates Paginated Account Ledger for an account.
   */
  async getAccountLedger(
    tenantId: string,
    query: AccountLedgerQueryDto,
  ): Promise<AccountLedgerReport> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const account = await tx.accountChart.findFirst({
        where: { tenantId, id: query.accountId },
      });
      if (!account) {
        throw new NotFoundException('Account not found');
      }

      const startDate = new Date(query.startDate);
      const endDate = new Date(query.endDate);

      // 1. Calculate opening balance before startDate
      const priorLines = await tx.journalEntryLine.findMany({
        where: {
          tenantId,
          accountId: query.accountId,
          journalEntry: {
            status: JournalStatus.POSTED,
            entryDate: { lt: startDate },
          },
        },
        select: {
          debitMinorUnits: true,
          creditMinorUnits: true,
        },
      });

      let openingDebit = 0n;
      let openingCredit = 0n;
      for (const pl of priorLines) {
        openingDebit += pl.debitMinorUnits;
        openingCredit += pl.creditMinorUnits;
      }

      const isDebitNormal =
        account.type === AccountType.ASSET || account.type === AccountType.EXPENSE;
      let runningBalance = isDebitNormal
        ? openingDebit - openingCredit
        : openingCredit - openingDebit;

      const openingBalanceStr = runningBalance.toString();

      // 2. Fetch lines within date range
      const [totalCount, periodLines] = await Promise.all([
        tx.journalEntryLine.count({
          where: {
            tenantId,
            accountId: query.accountId,
            journalEntry: {
              status: JournalStatus.POSTED,
              entryDate: { gte: startDate, lte: endDate },
            },
          },
        }),
        tx.journalEntryLine.findMany({
          where: {
            tenantId,
            accountId: query.accountId,
            journalEntry: {
              status: JournalStatus.POSTED,
              entryDate: { gte: startDate, lte: endDate },
            },
          },
          include: {
            journalEntry: true,
          },
          orderBy: [{ journalEntry: { entryDate: 'asc' } }, { journalEntry: { createdAt: 'asc' } }],
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),
      ]);

      const entries: Array<{
        voucherNumber: string;
        voucherType: any;
        entryDate: string;
        description: string;
        debitMinorUnits: string;
        creditMinorUnits: string;
        runningBalanceMinorUnits: string;
      }> = [];

      for (const line of periodLines) {
        if (isDebitNormal) {
          runningBalance += line.debitMinorUnits - line.creditMinorUnits;
        } else {
          runningBalance += line.creditMinorUnits - line.debitMinorUnits;
        }

        entries.push({
          voucherNumber: line.journalEntry.voucherNumber,
          voucherType: line.journalEntry.voucherType,
          entryDate: line.journalEntry.entryDate.toISOString().split('T')[0]!,
          description: line.description || line.journalEntry.description,
          debitMinorUnits: line.debitMinorUnits.toString(),
          creditMinorUnits: line.creditMinorUnits.toString(),
          runningBalanceMinorUnits: runningBalance.toString(),
        });
      }

      return {
        accountId: account.id,
        accountCode: account.code,
        accountName: account.name,
        startDate: query.startDate,
        endDate: query.endDate,
        openingBalanceMinorUnits: openingBalanceStr,
        closingBalanceMinorUnits: runningBalance.toString(),
        entries,
        totalCount,
      };
    });
  }

  /**
   * Cash Book: paginated cash/bank activity.
   */
  async getCashBook(
    tenantId: string,
    query: CashBookQueryDto,
  ): Promise<{ data: CashBookEntry[]; totalCount: number; page: number; limit: number }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const startDate = new Date(query.startDate);
      const endDate = new Date(query.endDate);

      // Find cash & bank accounts
      const cashAccounts = await tx.accountChart.findMany({
        where: {
          tenantId,
          type: AccountType.ASSET,
          isActive: true,
          OR: [
            { category: { contains: 'Cash', mode: 'insensitive' } },
            { category: { contains: 'Bank', mode: 'insensitive' } },
            { code: { startsWith: '101' } },
            { code: { startsWith: '102' } },
          ],
          ...(query.accountId ? { id: query.accountId } : {}),
        },
      });

      const cashAccountIds = cashAccounts.map((a) => a.id);

      const [totalCount, lines] = await Promise.all([
        tx.journalEntryLine.count({
          where: {
            tenantId,
            accountId: { in: cashAccountIds },
            journalEntry: {
              status: JournalStatus.POSTED,
              entryDate: { gte: startDate, lte: endDate },
            },
          },
        }),
        tx.journalEntryLine.findMany({
          where: {
            tenantId,
            accountId: { in: cashAccountIds },
            journalEntry: {
              status: JournalStatus.POSTED,
              entryDate: { gte: startDate, lte: endDate },
            },
          },
          include: {
            account: true,
            journalEntry: true,
          },
          orderBy: [{ journalEntry: { entryDate: 'asc' } }, { journalEntry: { createdAt: 'asc' } }],
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),
      ]);

      let running = 0n;
      const data: CashBookEntry[] = lines.map((l) => {
        running += l.debitMinorUnits - l.creditMinorUnits;
        return {
          voucherNumber: l.journalEntry.voucherNumber,
          voucherType: l.journalEntry.voucherType,
          entryDate: l.journalEntry.entryDate.toISOString().split('T')[0]!,
          description: l.description || l.journalEntry.description,
          accountCode: l.account.code,
          accountName: l.account.name,
          debitMinorUnits: l.debitMinorUnits.toString(),
          creditMinorUnits: l.creditMinorUnits.toString(),
          runningBalanceMinorUnits: running.toString(),
        };
      });

      return {
        data,
        totalCount,
        page: query.page,
        limit: query.limit,
      };
    });
  }
}
