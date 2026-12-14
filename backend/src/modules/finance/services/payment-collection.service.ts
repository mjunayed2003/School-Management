import crypto from 'node:crypto';
import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { PdfService } from '../../../core/pdf/pdf.service.js';
import { getPlatformPublicOrigin } from '../../../core/tenancy/tenant-resolver.service.js';
import { ReceiptCounterService } from './receipt-counter.service.js';
import { StudentLedgerService } from './student-ledger.service.js';
import { CashBookService } from './cash-book.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { CollectPaymentDto, PaymentMethod, PaymentResponse } from '../finance.types.js';
import type { PdfReceiptData } from '../../../core/pdf/pdf.types.js';

@Injectable()
export class PaymentCollectionService {
  private readonly logger = new Logger(PaymentCollectionService.name);

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(ReceiptCounterService)
    private readonly receiptCounterService: ReceiptCounterService,
    @Inject(StudentLedgerService)
    private readonly studentLedgerService: StudentLedgerService,
    @Inject(CashBookService)
    private readonly cashBookService: CashBookService,
    @Inject(PdfService)
    private readonly pdfService: PdfService,
  ) {}

  /**
   * Collects payment against one or more student invoices.
   * Handles idempotency, cash-book locking, overpayment rejection,
   * gap-free receipt generation, immutable ledger recording, and PDF receipt rendering.
   */
  async collectPayment(
    tenantId: string,
    dto: CollectPaymentDto,
    principal: AuthenticatedPrincipal,
  ): Promise<PaymentResponse> {
    const totalAmountPoisha = BigInt(dto.amountPoisha);
    if (totalAmountPoisha <= 0n) {
      throw new BadRequestException('Payment amount must be greater than zero.');
    }

    const paidAt = dto.paidAt ? new Date(dto.paidAt) : new Date();
    const effectiveIdempotencyKey =
      dto.idempotencyKey || `auto_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;

    // 1. Idempotency Check
    if (dto.idempotencyKey) {
      const existing = await this.tenantDb.run(tenantId, async (tx) => {
        return tx.payment.findUnique({
          where: {
            tenantId_idempotencyKey: {
              tenantId,
              idempotencyKey: dto.idempotencyKey!,
            },
          },
          include: {
            allocations: true,
          },
        });
      });

      if (existing) {
        this.logger.log(
          `Idempotent replay detected for key ${dto.idempotencyKey}. Returning existing payment ${existing.id}.`,
        );
        return this.mapPaymentToResponse(existing, existing.allocations);
      }
    }

    // 2. Cash Book Locking Verification
    await this.cashBookService.assertDayNotClosed(tenantId, principal.userId, paidAt);

    return this.tenantDb.run(tenantId, async (tx) => {
      // 3. Verify Student Exists
      const student = await tx.student.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: dto.studentId,
          },
        },
        include: {
          enrollments: {
            where: { status: 'ACTIVE' },
            include: {
              academicYear: true,
              level: true,
              section: true,
            },
            take: 1,
          },
        },
      });

      if (!student) {
        throw new NotFoundException('Student not found.');
      }

      const currentEnrollment = student.enrollments[0] ?? null;
      const academicYear =
        currentEnrollment?.academicYear.name ?? new Date().getFullYear().toString();
      const yearNum = parseInt(academicYear, 10) || new Date().getFullYear();

      // 4. Overpayment & Allocation Verification
      let sumAllocated = 0n;
      for (const alloc of dto.allocations) {
        const allocAmount = BigInt(alloc.amountPoisha);
        if (allocAmount <= 0n) {
          throw new BadRequestException(
            'Each allocation amount must be strictly greater than zero.',
          );
        }
        sumAllocated += allocAmount;

        // Anti-IDOR / Cross-Student Check: Invoice MUST exist and belong to the paying student
        const invoiceCheck = await (tx.invoice.findUnique
          ? tx.invoice.findUnique({
              where: { tenantId_id: { tenantId, id: alloc.invoiceId } },
              select: { id: true, studentId: true },
            })
          : tx.invoice.findUniqueOrThrow({
              where: { tenantId_id: { tenantId, id: alloc.invoiceId } },
            }));

        if (!invoiceCheck) {
          throw new NotFoundException(`Invoice ${alloc.invoiceId} not found.`);
        }

        if (invoiceCheck.studentId !== student.id) {
          throw new BadRequestException(
            `Security violation: Invoice ${alloc.invoiceId} does not belong to student ${student.id}`,
          );
        }

        const liveBalance = await this.studentLedgerService.getInvoiceLiveBalance(
          tx,
          tenantId,
          alloc.invoiceId,
        );

        if (allocAmount > liveBalance.remainingDuePoisha) {
          throw new BadRequestException(
            `Allocation amount (${allocAmount.toString()} poisha) exceeds remaining invoice due balance (${liveBalance.remainingDuePoisha.toString()} poisha) for invoice ${alloc.invoiceId}.`,
          );
        }
      }

      if (sumAllocated !== totalAmountPoisha) {
        throw new BadRequestException(
          `Total payment amount (${totalAmountPoisha.toString()}) does not match sum of invoice allocations (${sumAllocated.toString()}).`,
        );
      }

      // 5. Generate gap-free monotonic sequential receipt number
      const receiptNumber = await this.receiptCounterService.generateNextReceiptNumber(
        tx,
        tenantId,
        yearNum,
      );

      // 6. Create Payment record
      const payment = await tx.payment.create({
        data: {
          tenantId,
          studentId: student.id,
          receiptNumber,
          amount: totalAmountPoisha,
          paymentMethod: dto.method,
          status: 'COMPLETED',
          paidAt,
          receivedById: principal.userId,
          referenceNumber: dto.transactionRef ?? null,
          idempotencyKey: effectiveIdempotencyKey,
          notes: dto.notes ?? null,
        },
      });

      // 7. Create Allocations and update Invoices
      const allocationsResult: {
        id: string;
        invoiceId: string;
        amountPoisha: string;
      }[] = [];
      for (const alloc of dto.allocations) {
        const allocAmount = BigInt(alloc.amountPoisha);

        const invoice = await tx.invoice.findUniqueOrThrow({
          where: { tenantId_id: { tenantId, id: alloc.invoiceId } },
          include: { lines: true },
        });

        // Anti-IDOR / Cross-Student Check: Invoice MUST belong to the paying student
        if (invoice.studentId !== student.id) {
          throw new BadRequestException(
            `Security violation: Invoice ${alloc.invoiceId} does not belong to student ${student.id}`,
          );
        }

        // Find or fallback to line
        const targetLine = invoice.lines[0];
        let invoiceLineId: string;
        if (targetLine) {
          invoiceLineId = targetLine.id;
        } else {
          // If invoice has no lines, create a synthetic line for allocation reference
          const newLine = await tx.invoiceLine.create({
            data: {
              tenantId,
              invoiceId: invoice.id,
              feeHeadId: invoice.feePlanId, // fallback UUID
              feeHeadName: 'General Fee',
              grossAmount: allocAmount,
              discountAmount: 0n,
              fineAmount: 0n,
              netAmount: allocAmount,
              paidAmount: 0n,
            },
          });
          invoiceLineId = newLine.id;
        }

        const allocation = await tx.paymentAllocation.create({
          data: {
            tenantId,
            paymentId: payment.id,
            invoiceLineId,
            amount: allocAmount,
          },
        });
        allocationsResult.push({
          id: allocation.id,
          invoiceId: alloc.invoiceId,
          amountPoisha: allocation.amount.toString(),
        });

        // Record immutable ledger entry (type: PAYMENT, direction: CREDIT)
        await this.studentLedgerService.recordEntry(tx, {
          tenantId,
          studentId: student.id,
          invoiceId: alloc.invoiceId,
          paymentId: payment.id,
          entryType: 'PAYMENT',
          direction: 'CREDIT',
          amountPoisha: allocAmount,
          description: `Payment receipt #${receiptNumber} via ${dto.method}`,
          createdBy: principal.userId,
        });

        // Update invoice paid amount and status
        const newPaid = invoice.paidAmount + allocAmount;
        const totalPayable =
          invoice.totalNetAmount + invoice.totalFineAmount - invoice.totalDiscountAmount;
        const newStatus = newPaid >= totalPayable ? 'PAID' : 'PARTIALLY_PAID';

        await tx.invoice.update({
          where: { tenantId_id: { tenantId, id: alloc.invoiceId } },
          data: {
            paidAmount: newPaid,
            status: newStatus,
          },
        });
      }

      // Record immutable audit log
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'PAYMENT_COLLECTED',
        entityType: 'Payment',
        entityId: payment.id,
        newValues: {
          receiptNumber: payment.receiptNumber,
          studentId: student.id,
          amountPoisha: totalAmountPoisha.toString(),
          method: dto.method,
        },
      });

      return {
        id: payment.id,
        receiptNumber: payment.receiptNumber,
        studentId: payment.studentId,
        amountPoisha: payment.amount.toString(),
        method: payment.paymentMethod,
        status: payment.status,
        paidAt: payment.paidAt.toISOString(),
        receivedById: payment.receivedById,
        transactionRef: payment.referenceNumber,
        notes: payment.notes,
        allocations: allocationsResult,
        createdAt: payment.createdAt.toISOString(),
      };
    });
  }

  /**
   * Generates a downloadable PDF receipt buffer for an existing payment.
   */
  async generateReceiptPdfBuffer(
    tenantId: string,
    paymentId: string,
    locale: 'bn' | 'en' | 'ar' = 'bn',
  ): Promise<{ buffer: Buffer; fileName: string }> {
    const { payment, student, tenant, lines } = await this.tenantDb.run(tenantId, async (tx) => {
      const p = await tx.payment.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: paymentId,
          },
        },
        include: {
          allocations: {
            include: {
              invoiceLine: true,
            },
          },
        },
      });

      if (!p) {
        throw new NotFoundException('Payment not found.');
      }

      const s = await tx.student.findUnique({
        where: { tenantId_id: { tenantId, id: p.studentId } },
        include: {
          enrollments: {
            where: { status: 'ACTIVE' },
            include: {
              academicYear: true,
              level: true,
              section: true,
            },
            take: 1,
          },
        },
      });

      const t = await tx.tenant.findUnique({
        where: { id: tenantId },
      });

      const itemsList: { headName: string; amountPoisha: bigint }[] = [];
      for (const a of p.allocations) {
        itemsList.push({
          headName: a.invoiceLine?.feeHeadName || 'Educational & Tuition Fees',
          amountPoisha: a.amount,
        });
      }

      return { payment: p, student: s, tenant: t, lines: itemsList };
    });

    const currentEnrollment = student?.enrollments[0] ?? null;

    if (lines.length === 0) {
      lines.push({
        headName: 'Educational & Tuition Fees',
        amountPoisha: payment.amount,
      });
    }

    const receiptData: PdfReceiptData = {
      tenant: {
        nameBn: tenant?.nameBn || tenant?.name || 'স্মার্ট ক্যাম্পাস স্কুল অ্যান্ড কলেজ',
        nameEn: tenant?.nameEn || tenant?.name || 'Smart Campus School & College',
        address: 'ঢাকা, বাংলাদেশ',
        eiin: null,
      },
      receiptNumber: payment.receiptNumber,
      paymentDate: payment.paidAt,
      student: {
        id: student?.studentCode || 'N/A',
        name: student?.nameBn || student?.nameEn || 'Student',
        rollNo: currentEnrollment?.rollNumber || 'N/A',
        levelName: currentEnrollment?.level.name || 'General',
        sectionName: currentEnrollment?.section?.name ?? null,
        sessionYear: currentEnrollment?.academicYear.name || new Date().getFullYear().toString(),
      },
      paymentMethod: payment.paymentMethod,
      transactionReference: payment.referenceNumber,
      items: lines,
      totalAmountPoisha: payment.amount,
      receivedBy: payment.receivedById,
      verificationUrl: `${getPlatformPublicOrigin()}/verify/receipt/${payment.receiptNumber}`,
      locale,
    };

    const buffer = await this.pdfService.generateReceiptPdf(receiptData);
    const fileName = `Receipt-${payment.receiptNumber}.pdf`;

    return { buffer, fileName };
  }

  /**
   * Retrieves a single payment by ID.
   */
  async getPaymentById(tenantId: string, paymentId: string): Promise<PaymentResponse> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const payment = await tx.payment.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: paymentId,
          },
        },
        include: {
          allocations: {
            include: {
              invoiceLine: true,
            },
          },
        },
      });

      if (!payment) {
        throw new NotFoundException('Payment not found.');
      }

      return {
        id: payment.id,
        receiptNumber: payment.receiptNumber,
        studentId: payment.studentId,
        amountPoisha: payment.amount.toString(),
        method: payment.paymentMethod,
        status: payment.status,
        paidAt: payment.paidAt.toISOString(),
        receivedById: payment.receivedById,
        transactionRef: payment.referenceNumber,
        notes: payment.notes,
        allocations: payment.allocations.map(
          (a: {
            id: string;
            amount: bigint;
            invoiceLine?: { invoiceId?: string | null } | null;
          }) => ({
            id: a.id,
            invoiceId: a.invoiceLine?.invoiceId || '',
            amountPoisha: a.amount.toString(),
          }),
        ),
        createdAt: payment.createdAt.toISOString(),
      };
    });
  }

  private mapPaymentToResponse(
    payment: {
      id: string;
      receiptNumber: string;
      studentId: string;
      amount: bigint;
      paymentMethod: PaymentMethod;
      status: string;
      paidAt: Date;
      receivedById: string;
      referenceNumber?: string | null;
      bankName?: string | null;
      branchName?: string | null;
      chequeNumber?: string | null;
      idempotencyKey?: string | null;
      notes?: string | null;
      createdAt: Date;
    },
    allocations: {
      id: string;
      invoiceId?: string;
      invoiceLineId?: string;
      amount?: bigint;
      amountPoisha?: bigint | string;
    }[] = [],
  ): PaymentResponse {
    return {
      id: payment.id,
      receiptNumber: payment.receiptNumber,
      studentId: payment.studentId,
      amountPoisha: payment.amount.toString(),
      method: payment.paymentMethod,
      status: payment.status,
      paidAt: payment.paidAt.toISOString(),
      receivedById: payment.receivedById,
      transactionRef: payment.referenceNumber,
      bankName: payment.bankName ?? null,
      branchName: payment.branchName ?? null,
      chequeNumber: payment.chequeNumber ?? null,
      idempotencyKey: payment.idempotencyKey,
      notes: payment.notes,
      allocations: allocations.map((a) => ({
        id: a.id,
        invoiceId: a.invoiceId || a.invoiceLineId || '',
        amountPoisha: (a.amount ?? a.amountPoisha ?? 0n).toString(),
      })),
      createdAt: payment.createdAt.toISOString(),
    };
  }
}
