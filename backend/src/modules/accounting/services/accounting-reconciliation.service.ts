import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  ImportBankStatementDto,
  ReconcileBankLineDto,
} from '../dto/bank-reconciliation.dto.js';

function sanitizeFormulaInjection(value: string): string {
  const dangerousPrefixes = ['=', '+', '-', '@', '\t', '\r'];
  const trimmed = value.trim();
  if (dangerousPrefixes.some((p) => trimmed.startsWith(p))) {
    return `'${trimmed}`;
  }
  return trimmed;
}

function parseCsvRow(row: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < row.length; i++) {
    const char = row[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

@Injectable()
export class AccountingReconciliationService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Imports a bank account statement from CSV with formula-injection sanitization.
   */
  async importStatement(
    tenantId: string,
    dto: ImportBankStatementDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const account = await tx.accountChart.findFirst({
        where: { tenantId, id: dto.accountId, isReconcilable: true },
      });
      if (!account) {
        throw new BadRequestException('Account not found or not marked as reconcilable');
      }

      const statementDate = new Date(dto.statementDate);
      const statement = await tx.bankAccountStatement.create({
        data: {
          tenantId,
          accountId: dto.accountId,
          statementDate,
          openingBalanceMinorUnits: BigInt(dto.openingBalanceMinorUnits),
          closingBalanceMinorUnits: BigInt(dto.closingBalanceMinorUnits),
          fileName: dto.fileName ? sanitizeFormulaInjection(dto.fileName) : null,
          importedById: principal.userId,
        },
      });

      // Parse CSV lines: expected format "YYYY-MM-DD,description,reference,amountMinorUnits"
      const rows = dto.csvContent
        .split(/\r?\n/)
        .map((r) => r.trim())
        .filter((r) => r.length > 0);

      // Skip header if first line contains text like "date" or "amount"
      const dataRows = rows[0]?.toLowerCase().includes('date') ? rows.slice(1) : rows;

      let createdLinesCount = 0;
      for (const row of dataRows) {
        const parts = parseCsvRow(row);
        if (parts.length < 3) continue;

        const dateStr = parts[0];
        const desc = sanitizeFormulaInjection(parts[1] || 'Bank transaction');
        const ref = parts.length >= 4 ? sanitizeFormulaInjection(parts[2] || '') : null;
        const amountStr = parts.length >= 4 ? parts[3] : parts[2];

        if (!dateStr || !amountStr) continue;
        const amount = BigInt(amountStr || '0');
        const txDate = new Date(dateStr);
        if (isNaN(txDate.getTime())) continue;

        await tx.bankStatementLine.create({
          data: {
            tenantId,
            statementId: statement.id,
            transactionDate: txDate,
            description: desc,
            reference: ref,
            amountMinorUnits: amount,
            isReconciled: false,
          },
        });
        createdLinesCount++;
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'BANK_STATEMENT_IMPORTED',
        entityType: 'BankAccountStatement',
        entityId: statement.id,
        newValues: {
          accountId: dto.accountId,
          statementDate: dto.statementDate,
          linesImported: createdLinesCount,
        },
      });

      return {
        statementId: statement.id,
        linesCount: createdLinesCount,
      };
    });
  }

  /**
   * Matches a bank statement line with a general ledger journal line.
   */
  async reconcileLine(
    tenantId: string,
    dto: ReconcileBankLineDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const line = await tx.bankStatementLine.findFirst({
        where: { tenantId, id: dto.statementLineId },
        include: { statement: true },
      });

      if (!line) {
        throw new NotFoundException('Bank statement line not found');
      }

      if (line.isReconciled) {
        throw new BadRequestException('Bank statement line is already reconciled');
      }

      const journalLine = await tx.journalEntryLine.findFirst({
        where: {
          tenantId,
          id: dto.journalLineId,
          accountId: line.statement.accountId,
        },
        include: { journalEntry: true },
      });

      if (!journalLine) {
        throw new NotFoundException('Matching journal entry line not found for this account');
      }

      // Check if journal line was already reconciled
      const existingMatch = await tx.bankStatementLine.findFirst({
        where: { tenantId, reconciledJournalLineId: journalLine.id },
      });
      if (existingMatch) {
        throw new BadRequestException(
          'Journal entry line is already reconciled to another statement line',
        );
      }

      const updated = await tx.bankStatementLine.update({
        where: { id: line.id },
        data: {
          isReconciled: true,
          reconciledJournalLineId: journalLine.id,
          reconciledAt: new Date(),
          reconciledById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'BANK_LINE_RECONCILED',
        entityType: 'BankStatementLine',
        entityId: line.id,
        newValues: {
          reconciledJournalLineId: journalLine.id,
          amountMinorUnits: line.amountMinorUnits.toString(),
        },
      });

      return {
        id: updated.id,
        isReconciled: updated.isReconciled,
        reconciledJournalLineId: updated.reconciledJournalLineId,
      };
    });
  }

  async listStatements(tenantId: string, accountId?: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const statements = await tx.bankAccountStatement.findMany({
        where: {
          tenantId,
          ...(accountId ? { accountId } : {}),
        },
        include: {
          account: true,
          lines: {
            select: {
              id: true,
              isReconciled: true,
              amountMinorUnits: true,
            },
          },
        },
        orderBy: { statementDate: 'desc' },
        take: 50,
      });

      return statements.map((s) => {
        const reconciledCount = s.lines.filter((l) => l.isReconciled).length;
        return {
          id: s.id,
          tenantId: s.tenantId,
          accountId: s.accountId,
          accountCode: s.account.code,
          accountName: s.account.name,
          statementDate: s.statementDate.toISOString().split('T')[0],
          openingBalanceMinorUnits: s.openingBalanceMinorUnits.toString(),
          closingBalanceMinorUnits: s.closingBalanceMinorUnits.toString(),
          fileName: s.fileName,
          totalLines: s.lines.length,
          reconciledLines: reconciledCount,
          unreconciledLines: s.lines.length - reconciledCount,
        };
      });
    });
  }

  async getStatementDetails(tenantId: string, statementId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const statement = await tx.bankAccountStatement.findFirst({
        where: { tenantId, id: statementId },
        include: {
          account: true,
          lines: { orderBy: { transactionDate: 'asc' } },
        },
      });

      if (!statement) {
        throw new NotFoundException('Statement not found');
      }

      return {
        id: statement.id,
        tenantId: statement.tenantId,
        accountId: statement.accountId,
        accountCode: statement.account.code,
        accountName: statement.account.name,
        statementDate: statement.statementDate.toISOString().split('T')[0],
        openingBalanceMinorUnits: statement.openingBalanceMinorUnits.toString(),
        closingBalanceMinorUnits: statement.closingBalanceMinorUnits.toString(),
        lines: statement.lines.map((l) => ({
          id: l.id,
          transactionDate: l.transactionDate.toISOString().split('T')[0],
          description: l.description,
          reference: l.reference,
          amountMinorUnits: l.amountMinorUnits.toString(),
          isReconciled: l.isReconciled,
          reconciledJournalLineId: l.reconciledJournalLineId,
        })),
      };
    });
  }
}
