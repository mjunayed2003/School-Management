import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { StudentBalanceSummary } from '../finance.types.js';

export interface RecordLedgerEntryInput {
  tenantId: string;
  studentId: string;
  invoiceId?: string | null | undefined;
  paymentId?: string | null | undefined;
  entryType: 'INVOICE_CHARGE' | 'PAYMENT' | 'DISCOUNT_WAIVER' | 'LATE_FINE' | 'REFUND' | 'REVERSAL';
  direction: 'DEBIT' | 'CREDIT';
  amountPoisha: bigint;
  idempotencyKey?: string | null | undefined;
  referenceId?: string | null | undefined;
  notes?: string | null | undefined;
  description?: string | null | undefined;
  createdBy?: string | null | undefined;
}

@Injectable()
export class StudentLedgerService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Appends an immutable transaction record to the student ledger.
   * Supports both (tx, input) and (input, tx) signatures.
   */
  async recordEntry(
    arg1: Prisma.TransactionClient | RecordLedgerEntryInput,
    arg2?: RecordLedgerEntryInput | Prisma.TransactionClient,
  ): Promise<Prisma.StudentLedgerEntryGetPayload<Record<string, never>>> {
    let tx: Prisma.TransactionClient;
    let input: RecordLedgerEntryInput;

    if ('tenantId' in arg1) {
      input = arg1;
      tx = arg2 as Prisma.TransactionClient;
    } else {
      tx = arg1;
      input = arg2 as RecordLedgerEntryInput;
    }

    if (!tx) {
      return this.tenantDb.run(input.tenantId, async (client) => {
        return this.recordEntry(client, input);
      });
    }

    if (input.amountPoisha <= 0n) {
      throw new BadRequestException('Ledger entry amount must be strictly positive');
    }

    // 1. Fetch latest balance for student
    const latest = await tx.studentLedgerEntry.findFirst({
      where: {
        tenantId: input.tenantId,
        studentId: input.studentId,
      },
      orderBy: { createdAt: 'desc' },
      select: { balanceAfter: true },
    });

    const previousBalance = latest?.balanceAfter ?? 0n;
    const balanceAfter =
      input.direction === 'DEBIT'
        ? previousBalance + input.amountPoisha
        : previousBalance - input.amountPoisha;

    const notesText = (input.notes || input.description || '').trim();

    // 2. Append immutable record
    return tx.studentLedgerEntry.create({
      data: {
        tenantId: input.tenantId,
        studentId: input.studentId,
        invoiceId: input.invoiceId ?? null,
        paymentId: input.paymentId ?? null,
        entryType: input.entryType,
        direction: input.direction,
        amount: input.amountPoisha,
        balanceAfter,
        idempotencyKey: input.idempotencyKey ?? null,
        referenceId: input.referenceId ?? null,
        notes: notesText,
      },
    });
  }

  async getStudentBalanceSummary(
    tenantId: string,
    studentId: string,
  ): Promise<StudentBalanceSummary> {
    return this.getStudentBalance(tenantId, studentId);
  }

  /**
   * Derives a student's real-time financial balance directly from the immutable ledger.
   */
  async getStudentBalance(tenantId: string, studentId: string): Promise<StudentBalanceSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const entries = await tx.studentLedgerEntry.findMany({
        where: { tenantId, studentId },
        select: {
          direction: true,
          amount: true,
        },
      });

      let totalDebits = 0n;
      let totalCredits = 0n;

      for (const e of entries) {
        if (e.direction === 'DEBIT') {
          totalDebits += e.amount;
        } else {
          totalCredits += e.amount;
        }
      }

      const unpaidInvoiceCount = await tx.invoice.count({
        where: {
          tenantId,
          studentId,
          status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
        },
      });

      return {
        studentId,
        totalDebitsPoisha: totalDebits,
        totalCreditsPoisha: totalCredits,
        currentBalancePoisha: totalDebits - totalCredits,
        unpaidInvoiceCount,
      };
    });
  }

  /**
   * Derives an invoice's live balance directly from immutable ledger transactions.
   * Supports (tx, tenantId, invoiceId) and (tenantId, invoiceId, tx?).
   */
  async getInvoiceLiveBalance(
    arg1: Prisma.TransactionClient | string,
    arg2: string,
    arg3?: string | Prisma.TransactionClient,
  ): Promise<{
    totalGrossPoisha: bigint;
    totalDiscountPoisha: bigint;
    totalFinePoisha: bigint;
    totalNetPoisha: bigint;
    paidAmountPoisha: bigint;
    remainingDuePoisha: bigint;
  }> {
    let tx: Prisma.TransactionClient | undefined;
    let tenantId: string;
    let invoiceId: string;

    if (typeof arg1 === 'string') {
      tenantId = arg1;
      invoiceId = arg2;
      tx = arg3 as Prisma.TransactionClient | undefined;
    } else {
      tx = arg1;
      tenantId = arg2;
      invoiceId = arg3 as string;
    }

    if (!tx) {
      return this.tenantDb.run(tenantId, async (client) => {
        return this.getInvoiceLiveBalance(client, tenantId, invoiceId);
      });
    }
    const invoice = await tx.invoice.findUnique({
      where: { tenantId_id: { tenantId, id: invoiceId } },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    const ledgerEntries = await tx.studentLedgerEntry.findMany({
      where: { tenantId, invoiceId },
      select: {
        entryType: true,
        direction: true,
        amount: true,
      },
    });

    let paidAmount = 0n;
    let waiverAmount = 0n;
    let refundAmount = 0n;
    let lateFineAmount = 0n;

    for (const e of ledgerEntries) {
      if (e.entryType === 'PAYMENT' && e.direction === 'CREDIT') {
        paidAmount += e.amount;
      } else if (e.entryType === 'DISCOUNT_WAIVER' && e.direction === 'CREDIT') {
        waiverAmount += e.amount;
      } else if (e.entryType === 'REFUND' && e.direction === 'DEBIT') {
        refundAmount += e.amount;
      } else if (e.entryType === 'LATE_FINE' && e.direction === 'DEBIT') {
        lateFineAmount += e.amount;
      }
    }

    const effectivePaid = paidAmount - refundAmount;
    const totalNet = invoice.totalNetAmount + lateFineAmount - waiverAmount;
    const remainingDue = totalNet > effectivePaid ? totalNet - effectivePaid : 0n;

    return {
      totalGrossPoisha: invoice.totalGrossAmount,
      totalDiscountPoisha: invoice.totalDiscountAmount + waiverAmount,
      totalFinePoisha: invoice.totalFineAmount + lateFineAmount,
      totalNetPoisha: totalNet,
      paidAmountPoisha: effectivePaid,
      remainingDuePoisha: remainingDue,
    };
  }

  /**
   * Reverses a previous transaction by appending a compensating ledger entry.
   */
  async createReversingEntry(
    tx: Prisma.TransactionClient,
    tenantId: string,
    originalEntryId: string,
    reason: string,
  ) {
    const original = await tx.studentLedgerEntry.findFirst({
      where: { tenantId, id: originalEntryId },
    });

    if (!original) {
      throw new NotFoundException('Ledger entry to reverse was not found');
    }

    // Inverse direction: DEBIT -> CREDIT, CREDIT -> DEBIT
    const reverseDirection: 'DEBIT' | 'CREDIT' =
      original.direction === 'DEBIT' ? 'CREDIT' : 'DEBIT';

    return this.recordEntry(tx, {
      tenantId,
      studentId: original.studentId,
      invoiceId: original.invoiceId,
      paymentId: original.paymentId,
      entryType: 'REVERSAL',
      direction: reverseDirection,
      amountPoisha: original.amount,
      referenceId: original.id,
      notes: `Reversal of entry ${original.id}: ${reason.trim()}`,
    });
  }

  /**
   * Programmatic block ensuring application code never mutates ledger rows.
   */
  preventMutation(): never {
    throw new ForbiddenException(
      'Ledger violation: UPDATE and DELETE operations are strictly prohibited on student_ledger_entries',
    );
  }
}
