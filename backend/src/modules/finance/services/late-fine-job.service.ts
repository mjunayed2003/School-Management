import { Inject, Injectable, Logger } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { StudentLedgerService } from './student-ledger.service.js';

export interface LateFineExecutionResult {
  evaluatedCount: number;
  finesAppliedCount: number;
  totalFinePoisha: string;
}

@Injectable()
export class LateFineJobService {
  private readonly logger = new Logger(LateFineJobService.name);

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(StudentLedgerService)
    private readonly studentLedgerService: StudentLedgerService,
  ) {}

  /**
   * Idempotent scheduled job to evaluate overdue invoices and apply late fines.
   * Ensures fines are not double-charged on the same date for an invoice.
   */
  async processOverdueInvoices(
    tenantId: string,
    executionDate: Date = new Date(),
    defaultFinePoisha: bigint = 5000n, // 50.00 BDT default late fine
    graceDays: number = 3,
  ): Promise<LateFineExecutionResult> {
    const dateStr = executionDate.toISOString().split('T')[0]!;
    const graceCutoff = new Date(executionDate.getTime() - graceDays * 24 * 60 * 60 * 1000);

    return this.tenantDb.run(tenantId, async (tx) => {
      // Find invoices whose due date has passed the grace period
      const overdueInvoices = await tx.invoice.findMany({
        where: {
          tenantId,
          status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
          dueDate: { lt: graceCutoff },
        },
        include: {
          feePlan: true,
        },
      });

      let finesAppliedCount = 0;
      let totalFineAccumulated = 0n;

      for (const invoice of overdueInvoices) {
        // Check live balance
        const liveBalance = await this.studentLedgerService.getInvoiceLiveBalance(
          tx,
          tenantId,
          invoice.id,
        );

        if (liveBalance.remainingDuePoisha <= 0n) {
          continue;
        }

        // Check idempotency: did we already record a LATE_FINE for this invoice on this date?
        const existingFineToday = await tx.studentLedgerEntry.findFirst({
          where: {
            tenantId,
            invoiceId: invoice.id,
            entryType: 'LATE_FINE',
            createdAt: {
              gte: new Date(`${dateStr}T00:00:00.000Z`),
              lte: new Date(`${dateStr}T23:59:59.999Z`),
            },
          },
        });

        if (existingFineToday) {
          // Already fined today
          continue;
        }

        const fineToApply = defaultFinePoisha;

        // 1. Immutable ledger DEBIT entry
        await this.studentLedgerService.recordEntry(tx, {
          tenantId,
          studentId: invoice.studentId,
          invoiceId: invoice.id,
          entryType: 'LATE_FINE',
          direction: 'DEBIT',
          amountPoisha: fineToApply,
          description: `Late fine applied for overdue invoice #${invoice.invoiceNumber} (${dateStr})`,
        });

        // 2. Update invoice totalFineAmount and mark OVERDUE
        await tx.invoice.update({
          where: { tenantId_id: { tenantId, id: invoice.id } },
          data: {
            totalFineAmount: invoice.totalFineAmount + fineToApply,
            status: 'OVERDUE',
          },
        });

        // 3. Record audit log
        await this.auditService.record(tx, {
          tenantId,
          userId: 'system',
          actorRole: 'SYSTEM',
          action: 'LATE_FINE_APPLIED',
          entityType: 'Invoice',
          entityId: invoice.id,
          newValues: {
            invoiceNumber: invoice.invoiceNumber,
            finePoisha: fineToApply.toString(),
            executionDate: dateStr,
          },
        });

        finesAppliedCount++;
        totalFineAccumulated += fineToApply;
      }

      this.logger.log(
        `Processed overdue invoices for tenant ${tenantId}. Evaluated: ${overdueInvoices.length}, Fines applied: ${finesAppliedCount}, Total fine: ${totalFineAccumulated.toString()} poisha.`,
      );

      return {
        evaluatedCount: overdueInvoices.length,
        finesAppliedCount,
        totalFinePoisha: totalFineAccumulated.toString(),
      };
    });
  }
}
