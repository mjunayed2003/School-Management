import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { JournalStatus, VoucherType, AccountingSourceModule } from '@prisma/client';
import type {
  CreateJournalVoucherDto,
  ReverseJournalVoucherDto,
  JournalVoucherQueryDto,
} from '../dto/journal.dto.js';
import type { JournalEntryDetail } from '../accounting.types.js';

@Injectable()
export class AccountingVoucherService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Creates a balanced double-entry journal voucher with locked gap-free numbering.
   */
  async createVoucher(
    tenantId: string,
    dto: CreateJournalVoucherDto,
    principal: AuthenticatedPrincipal,
    options?: {
      sourceModule?: AccountingSourceModule;
      sourceReference?: string;
      idempotencyKey?: string;
      isAutoPosted?: boolean;
    },
  ): Promise<JournalEntryDetail> {
    if (!dto.lines || dto.lines.length < 2) {
      throw new BadRequestException('A double-entry voucher must have at least 2 lines');
    }

    // Verify balance: sum(debits) === sum(credits)
    let totalDebit = 0n;
    let totalCredit = 0n;

    for (const line of dto.lines) {
      const debit = BigInt(line.debitMinorUnits || '0');
      const credit = BigInt(line.creditMinorUnits || '0');
      if (debit < 0n || credit < 0n) {
        throw new BadRequestException('Debit and credit amounts must be non-negative');
      }
      if (debit > 0n && credit > 0n) {
        throw new BadRequestException('A line cannot have both debit and credit amounts');
      }
      if (debit === 0n && credit === 0n) {
        throw new BadRequestException('A line must have either debit or credit amount');
      }
      totalDebit += debit;
      totalCredit += credit;
    }

    if (totalDebit !== totalCredit) {
      throw new BadRequestException(
        `Double-entry balance violation: total debits (${totalDebit}) must equal total credits (${totalCredit})`,
      );
    }

    if (totalDebit === 0n) {
      throw new BadRequestException('Total voucher amount must be greater than zero');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      // Check idempotency if key provided
      if (options?.idempotencyKey) {
        const existing = await tx.journalEntry.findFirst({
          where: { tenantId, idempotencyKey: options.idempotencyKey },
          include: {
            lines: {
              include: { account: true },
              orderBy: { lineNumber: 'asc' },
            },
          },
        });
        if (existing) {
          return this.mapToDetail(existing);
        }
      }

      // Determine and validate accounting period
      const entryDate = new Date(dto.entryDate);
      let period = null;

      if (dto.periodId) {
        period = await tx.accountingPeriod.findFirst({
          where: { tenantId, id: dto.periodId },
        });
      } else {
        period = await tx.accountingPeriod.findFirst({
          where: {
            tenantId,
            startDate: { lte: entryDate },
            endDate: { gte: entryDate },
          },
        });
      }

      if (!period) {
        throw new BadRequestException(
          `No active accounting period found for entry date ${dto.entryDate}`,
        );
      }

      if (period.isClosed || period.isLocked) {
        throw new BadRequestException(
          `Accounting period '${period.name}' is closed or locked. Cannot post voucher.`,
        );
      }

      // Verify all account IDs exist and are active
      const accountIds = [...new Set(dto.lines.map((l) => l.accountId))];
      const accounts = await tx.accountChart.findMany({
        where: { tenantId, id: { in: accountIds } },
      });
      if (accounts.length !== accountIds.length) {
        throw new NotFoundException('One or more account charts do not exist');
      }
      for (const acc of accounts) {
        if (!acc.isActive) {
          throw new BadRequestException(`Account '${acc.code} - ${acc.name}' is inactive`);
        }
        if (acc.isHeader) {
          throw new BadRequestException(`Cannot post directly to header account '${acc.code}'`);
        }
      }

      // Verify restricted fund checks if fundId present
      for (const line of dto.lines) {
        if (line.fundId) {
          const fund = await tx.donationFund.findFirst({
            where: { tenantId, id: line.fundId },
          });
          if (!fund) {
            throw new NotFoundException(`Donation fund '${line.fundId}' not found`);
          }
          if (!fund.isActive) {
            throw new BadRequestException(`Donation fund '${fund.name}' is inactive`);
          }
          // If expensing from restricted fund, verify purpose
          const acc = accounts.find((a) => a.id === line.accountId);
          if (fund.isRestricted && acc && acc.type === 'EXPENSE') {
            // Validate allowed purpose keyword match or classification
            const STOP_WORDS = new Set([
              'and',
              'for',
              'the',
              'with',
              'only',
              'all',
              'any',
              'per',
              'from',
              'into',
            ]);
            const purposeKeywords = fund.allowedPurpose
              .toLowerCase()
              .split(/[\s,.;:()]+/)
              .filter((w) => w.length > 3 && !STOP_WORDS.has(w));
            const accountDesc = `${acc.code} ${acc.name} ${acc.category}`.toLowerCase();
            const matchesPurpose = purposeKeywords.some((kw) => accountDesc.includes(kw));
            if (
              !matchesPurpose &&
              !accountDesc.includes('welfare') &&
              !accountDesc.includes('donation') &&
              !accountDesc.includes('zakat')
            ) {
              throw new BadRequestException(
                `Restricted fund '${fund.name}' cannot be used for expense account '${acc.name}'. Allowed purpose: ${fund.allowedPurpose}`,
              );
            }
          }
        }
      }

      // Locked gap-free voucher counter per (tenant_id, voucher_type, fiscal_year)
      const fiscalYear = period.fiscalYear;
      const counter = await tx.voucherCounter.upsert({
        where: {
          tenantId_voucherType_fiscalYear: {
            tenantId,
            voucherType: dto.voucherType,
            fiscalYear,
          },
        },
        update: {
          lastNumber: { increment: 1 },
        },
        create: {
          tenantId,
          voucherType: dto.voucherType,
          fiscalYear,
          lastNumber: 1,
        },
      });

      const typePrefix =
        dto.voucherType === VoucherType.RECEIPT
          ? 'REC'
          : dto.voucherType === VoucherType.PAYMENT
            ? 'PAY'
            : dto.voucherType === VoucherType.JOURNAL
              ? 'JRN'
              : 'CNT';
      const voucherNumber = `VCH-${fiscalYear}-${typePrefix}-${String(counter.lastNumber).padStart(5, '0')}`;

      // Create journal entry header
      const isAuto = options?.isAutoPosted ?? false;
      const entry = await tx.journalEntry.create({
        data: {
          tenantId,
          voucherNumber,
          voucherType: dto.voucherType,
          entryDate,
          description: dto.description,
          status: isAuto ? JournalStatus.POSTED : JournalStatus.DRAFT,
          totalDebitMinorUnits: totalDebit,
          totalCreditMinorUnits: totalCredit,
          periodId: period.id,
          idempotencyKey: options?.idempotencyKey,
          sourceModule: options?.sourceModule ?? AccountingSourceModule.MANUAL,
          sourceReference: options?.sourceReference,
          isAutoPosted: isAuto,
          isReversal: false,
          createdById: principal.userId,
          approvedById: isAuto ? principal.userId : undefined,
          postedAt: isAuto ? new Date() : null,
        },
      });

      // Create lines
      for (let i = 0; i < dto.lines.length; i++) {
        const line = dto.lines[i];
        if (!line) continue;
        await tx.journalEntryLine.create({
          data: {
            tenantId,
            journalEntryId: entry.id,
            accountId: line.accountId,
            debitMinorUnits: BigInt(line.debitMinorUnits || '0'),
            creditMinorUnits: BigInt(line.creditMinorUnits || '0'),
            description: line.description,
            fundId: line.fundId,
            department: line.department,
            lineNumber: i + 1,
          },
        });
      }

      // Handle attachments if provided
      if (dto.attachments && dto.attachments.length > 0) {
        for (const att of dto.attachments) {
          const buffer = Buffer.from(att.fileContentBase64, 'base64');
          if (buffer.length > 10 * 1024 * 1024) {
            throw new BadRequestException(`Attachment '${att.fileName}' exceeds 10MB limit`);
          }
          const checksumSha256 = createHash('sha256').update(buffer).digest('hex');
          const storageKey = `tenants/${tenantId}/vouchers/${entry.id}/${att.fileName}`;

          await tx.voucherAttachment.create({
            data: {
              tenantId,
              journalEntryId: entry.id,
              fileName: att.fileName,
              storageKey,
              fileSizeBytes: buffer.length,
              mimeType: 'application/octet-stream',
              checksumSha256,
              uploadedById: principal.userId,
            },
          });
        }
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'JOURNAL_VOUCHER_CREATED',
        entityType: 'JournalEntry',
        entityId: entry.id,
        newValues: {
          voucherNumber,
          voucherType: dto.voucherType,
          totalAmount: totalDebit.toString(),
          lineCount: dto.lines.length,
        },
      });

      const complete = await tx.journalEntry.findFirstOrThrow({
        where: { tenantId, id: entry.id },
        include: {
          lines: {
            include: { account: true },
            orderBy: { lineNumber: 'asc' },
          },
        },
      });

      return this.mapToDetail(complete);
    });
  }

  /**
   * Approves a draft voucher with strict maker-checker enforcement.
   */
  async approveVoucher(
    tenantId: string,
    voucherId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<JournalEntryDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const voucher = await tx.journalEntry.findFirst({
        where: { tenantId, id: voucherId },
        include: {
          lines: {
            include: { account: true },
            orderBy: { lineNumber: 'asc' },
          },
        },
      });

      if (!voucher) {
        throw new NotFoundException('Journal voucher not found');
      }

      // Maker-checker rule: Creator cannot approve own voucher
      if (voucher.createdById === principal.userId) {
        throw new ForbiddenException(
          'Maker-checker violation: Preparer cannot approve own voucher',
        );
      }

      if (voucher.status === JournalStatus.POSTED) {
        return this.mapToDetail(voucher);
      }

      if (voucher.status === JournalStatus.REVERSED) {
        throw new BadRequestException('Cannot approve a reversed voucher');
      }

      const updated = await tx.journalEntry.update({
        where: { tenantId_id: { tenantId, id: voucher.id } },
        data: {
          status: JournalStatus.POSTED,
          approvedById: principal.userId,
          postedAt: new Date(),
        },
        include: {
          lines: {
            include: { account: true },
            orderBy: { lineNumber: 'asc' },
          },
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'JOURNAL_VOUCHER_APPROVED',
        entityType: 'JournalEntry',
        entityId: voucher.id,
        oldValues: { status: voucher.status },
        newValues: { status: JournalStatus.POSTED, approvedById: principal.userId },
      });

      return this.mapToDetail(updated);
    });
  }

  /**
   * Reverses a posted journal voucher by creating a balanced reversing entry.
   */
  async reverseVoucher(
    tenantId: string,
    voucherId: string,
    dto: ReverseJournalVoucherDto,
    principal: AuthenticatedPrincipal,
  ): Promise<JournalEntryDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const original = await tx.journalEntry.findFirst({
        where: { tenantId, id: voucherId },
        include: {
          lines: {
            include: { account: true },
            orderBy: { lineNumber: 'asc' },
          },
        },
      });

      if (!original) {
        throw new NotFoundException('Original journal voucher not found');
      }

      if (original.status === JournalStatus.REVERSED) {
        throw new BadRequestException('Voucher has already been reversed');
      }

      if (original.isReversal) {
        throw new BadRequestException('Cannot reverse a reversal voucher');
      }

      // Check period for reversal date
      const reversalDate = new Date(dto.reversalDate);
      const period = await tx.accountingPeriod.findFirst({
        where: {
          tenantId,
          startDate: { lte: reversalDate },
          endDate: { gte: reversalDate },
        },
      });

      if (!period) {
        throw new BadRequestException(
          `No active accounting period found for reversal date ${dto.reversalDate}`,
        );
      }

      if (period.isClosed || period.isLocked) {
        throw new BadRequestException(
          `Accounting period '${period.name}' is closed or locked. Cannot post reversal.`,
        );
      }

      // Generate gap-free voucher number for reversal
      const fiscalYear = period.fiscalYear;
      const counter = await tx.voucherCounter.upsert({
        where: {
          tenantId_voucherType_fiscalYear: {
            tenantId,
            voucherType: original.voucherType,
            fiscalYear,
          },
        },
        update: {
          lastNumber: { increment: 1 },
        },
        create: {
          tenantId,
          voucherType: original.voucherType,
          fiscalYear,
          lastNumber: 1,
        },
      });

      const typePrefix =
        original.voucherType === VoucherType.RECEIPT
          ? 'REC'
          : original.voucherType === VoucherType.PAYMENT
            ? 'PAY'
            : original.voucherType === VoucherType.JOURNAL
              ? 'JRN'
              : 'CNT';
      const voucherNumber = `VCH-${fiscalYear}-${typePrefix}-${String(counter.lastNumber).padStart(5, '0')}`;

      // Create reversal entry header
      const reversalEntry = await tx.journalEntry.create({
        data: {
          tenantId,
          voucherNumber,
          voucherType: original.voucherType,
          entryDate: reversalDate,
          description: `[REVERSAL of ${original.voucherNumber}]: ${dto.reason}`,
          status: JournalStatus.POSTED,
          totalDebitMinorUnits: original.totalCreditMinorUnits,
          totalCreditMinorUnits: original.totalDebitMinorUnits,
          periodId: period.id,
          sourceModule: AccountingSourceModule.MANUAL,
          sourceReference: original.voucherNumber,
          isAutoPosted: false,
          isReversal: true,
          reversedEntryId: original.id,
          createdById: principal.userId,
          approvedById: principal.userId,
          postedAt: new Date(),
        },
      });

      // Invert debits and credits for all lines
      for (let i = 0; i < original.lines.length; i++) {
        const line = original.lines[i];
        if (!line) continue;
        await tx.journalEntryLine.create({
          data: {
            tenantId,
            journalEntryId: reversalEntry.id,
            accountId: line.accountId,
            // Swap debit and credit
            debitMinorUnits: line.creditMinorUnits,
            creditMinorUnits: line.debitMinorUnits,
            description: `Reversal: ${line.description || original.description}`,
            fundId: line.fundId,
            department: line.department,
            lineNumber: i + 1,
          },
        });
      }

      // Mark original entry as REVERSED
      await tx.journalEntry.update({
        where: { tenantId_id: { tenantId, id: original.id } },
        data: { status: JournalStatus.REVERSED },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'JOURNAL_VOUCHER_REVERSED',
        entityType: 'JournalEntry',
        entityId: original.id,
        oldValues: { status: original.status },
        newValues: {
          status: JournalStatus.REVERSED,
          reversalVoucherNumber: voucherNumber,
          reason: dto.reason,
        },
      });

      const complete = await tx.journalEntry.findFirstOrThrow({
        where: { tenantId, id: reversalEntry.id },
        include: {
          lines: {
            include: { account: true },
            orderBy: { lineNumber: 'asc' },
          },
        },
      });

      return this.mapToDetail(complete);
    });
  }

  async getVoucherById(tenantId: string, id: string): Promise<JournalEntryDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const entry = await tx.journalEntry.findFirst({
        where: { tenantId, id },
        include: {
          lines: {
            include: { account: true },
            orderBy: { lineNumber: 'asc' },
          },
        },
      });

      if (!entry) {
        throw new NotFoundException('Journal voucher not found');
      }

      return this.mapToDetail(entry);
    });
  }

  async listVouchers(
    tenantId: string,
    query: JournalVoucherQueryDto,
  ): Promise<{ data: JournalEntryDetail[]; total: number; page: number; limit: number }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Record<string, unknown> = { tenantId };
      if (query.voucherType) where.voucherType = query.voucherType;
      if (query.status) where.status = query.status;
      if (query.startDate || query.endDate) {
        where.entryDate = {
          ...(query.startDate ? { gte: new Date(query.startDate) } : {}),
          ...(query.endDate ? { lte: new Date(query.endDate) } : {}),
        };
      }

      const [total, items] = await Promise.all([
        tx.journalEntry.count({ where }),
        tx.journalEntry.findMany({
          where,
          include: {
            lines: {
              include: { account: true },
              orderBy: { lineNumber: 'asc' },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
        }),
      ]);

      return {
        data: items.map((i) => this.mapToDetail(i)),
        total,
        page: query.page,
        limit: query.limit,
      };
    });
  }

  public mapToDetail(entry: {
    id: string;
    tenantId: string;
    voucherNumber: string;
    voucherType: VoucherType;
    entryDate: Date;
    description: string;
    status: JournalStatus;
    totalDebitMinorUnits: bigint;
    totalCreditMinorUnits: bigint;
    periodId: string;
    idempotencyKey?: string | null;
    sourceModule: AccountingSourceModule;
    sourceReference?: string | null;
    isAutoPosted: boolean;
    isReversal: boolean;
    reversedEntryId?: string | null;
    createdById: string;
    approvedById?: string | null;
    postedAt?: Date | null;
    lines: Array<{
      id: string;
      accountId: string;
      account?: { code?: string; name?: string } | null;
      debitMinorUnits: bigint;
      creditMinorUnits: bigint;
      description?: string | null;
      fundId?: string | null;
      department?: string | null;
      lineNumber: number;
    }>;
    createdAt: Date;
    updatedAt: Date;
  }): JournalEntryDetail {
    return {
      id: entry.id,
      tenantId: entry.tenantId,
      voucherNumber: entry.voucherNumber,
      voucherType: entry.voucherType,
      entryDate: entry.entryDate.toISOString().split('T')[0]!,
      description: entry.description,
      status: entry.status,
      totalDebitMinorUnits: entry.totalDebitMinorUnits.toString(),
      totalCreditMinorUnits: entry.totalCreditMinorUnits.toString(),
      periodId: entry.periodId,
      idempotencyKey: entry.idempotencyKey ?? null,
      sourceModule: entry.sourceModule,
      sourceReference: entry.sourceReference ?? null,
      isAutoPosted: entry.isAutoPosted,
      isReversal: entry.isReversal,
      reversedEntryId: entry.reversedEntryId ?? null,
      createdById: entry.createdById,
      approvedById: entry.approvedById ?? null,
      postedAt: entry.postedAt?.toISOString() ?? null,
      lines: entry.lines.map((l) => ({
        id: l.id,
        accountId: l.accountId,
        ...(l.account?.code !== undefined ? { accountCode: l.account.code } : {}),
        ...(l.account?.name !== undefined ? { accountName: l.account.name } : {}),
        debitMinorUnits: l.debitMinorUnits.toString(),
        creditMinorUnits: l.creditMinorUnits.toString(),
        ...(l.description != null ? { description: l.description } : {}),
        fundId: l.fundId ?? null,
        department: l.department ?? null,
        lineNumber: l.lineNumber,
      })),
      createdAt: entry.createdAt.toISOString(),
      updatedAt: entry.updatedAt.toISOString(),
    };
  }
}
