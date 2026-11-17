import crypto from 'node:crypto';
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { FeeStructurePublicApi } from '../../fee-structure/fee-structure.public-api.js';
import type { GuardiansPublicService } from '../../guardians/guardians.public-api.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import type {
  BulkInvoiceResult,
  InvoiceGenerationPreview,
  InvoiceSummary,
} from '../finance.types.js';
import type { GenerateBulkInvoicesDto } from '../dto/finance.dto.js';
import { StudentLedgerService } from './student-ledger.service.js';

@Injectable()
export class InvoiceService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(StudentLedgerService)
    private readonly ledgerService: StudentLedgerService,
    @Optional()
    @Inject('FeeStructurePublicApi')
    private readonly feeStructurePublicApi?: FeeStructurePublicApi,
    @Optional()
    @Inject('GuardiansPublicService')
    private readonly guardiansPublicService?: GuardiansPublicService,
    @Optional()
    @Inject('StudentsPublicService')
    private readonly studentsPublicService?: StudentsPublicService,
  ) {}

  /**
   * Generates bulk invoices from a fee plan with optional preview-only mode.
   * Strictly idempotent per (tenantId, studentId, feePlanId, period).
   */
  async generateBulkInvoices(
    tenantId: string,
    dto: GenerateBulkInvoicesDto,
    principal?: AuthenticatedPrincipal,
  ): Promise<BulkInvoiceResult | { previews: InvoiceGenerationPreview[] }> {
    const issueDate = new Date(dto.issueDate);
    const dueDate = new Date(dto.dueDate);

    // 1. Verify and lock the fee plan (so historical fee plan version is frozen)
    let feePlanVersion = 1;
    let feePlanCode = 'PLAN';

    if (this.feeStructurePublicApi) {
      const plan = await this.feeStructurePublicApi.getFeePlanById(tenantId, dto.feePlanId);
      if (!plan) {
        throw new NotFoundException('Fee plan not found');
      }
      feePlanVersion = plan.version;
      feePlanCode = plan.code;

      if (!dto.previewOnly) {
        await this.feeStructurePublicApi.lockFeePlan(
          tenantId,
          dto.feePlanId,
          principal?.userId ?? 'SYSTEM',
        );
      }
    }

    // 2. Resolve eligible students
    const targetStudents = await this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.StudentWhereInput = {
        tenantId,
        status: 'ACTIVE',
        ...(dto.studentIds && dto.studentIds.length > 0
          ? { id: { in: dto.studentIds } }
          : {
              enrollments: {
                some: {
                  tenantId,
                  academicYearId: dto.academicYearId,
                  status: 'ACTIVE',
                },
              },
            }),
      };

      return tx.student.findMany({
        where,
        select: {
          id: true,
          studentCode: true,
          nameEn: true,
          nameBn: true,
          currentLevelId: true,
          categoryId: true,
        },
      });
    });

    if (targetStudents.length === 0) {
      throw new BadRequestException('No active eligible students found for invoice generation');
    }

    // 3. Handle preview mode
    if (dto.previewOnly) {
      const previews: InvoiceGenerationPreview[] = [];

      await this.tenantDb.run(tenantId, async (tx) => {
        for (const student of targetStudents) {
          const existing = await tx.invoice.findUnique({
            where: {
              tenantId_studentId_feePlanId_period: {
                tenantId,
                studentId: student.id,
                feePlanId: dto.feePlanId,
                period: dto.period,
              },
            },
          });

          if (existing) {
            previews.push({
              studentId: student.id,
              studentCode: student.studentCode,
              studentName: student.nameEn || student.nameBn,
              feePlanId: dto.feePlanId,
              feePlanCode,
              feePlanVersion,
              period: dto.period,
              grossAmountPoisha: existing.totalGrossAmount,
              discountAmountPoisha: existing.totalDiscountAmount,
              fineAmountPoisha: existing.totalFineAmount,
              netAmountPoisha: existing.totalNetAmount,
              itemCount: 0,
              willCreate: false,
              skipReason: 'Invoice already exists for this period',
            });
            continue;
          }

          let calculation = {
            grossAmount: 500000n,
            totalDiscountAmount: 0n,
            totalFineAmount: 0n,
            netAmount: 500000n,
            items: [] as {
              feeHeadId: string;
              feeHeadName: string;
              grossAmount: bigint;
              discountAmount: bigint;
              fineAmount?: bigint | undefined;
              netAmount: bigint;
            }[],
          };

          if (this.feeStructurePublicApi) {
            const calc = await this.feeStructurePublicApi.calculateStudentFees(tenantId, {
              feePlanId: dto.feePlanId,
              studentId: student.id,
              levelId: student.currentLevelId || '',
              siblingCount: 0,
              roundingRule: 'HALF_UP',
              studentCategoryId: student.categoryId ?? undefined,
              dueDate: dto.dueDate,
            });
            if (calc) {
              calculation = {
                grossAmount: calc.grossAmount,
                totalDiscountAmount: calc.totalDiscountAmount,
                totalFineAmount: calc.totalFineAmount,
                netAmount: calc.netAmount,
                items: calc.items,
              };
            }
          }

          previews.push({
            studentId: student.id,
            studentCode: student.studentCode,
            studentName: student.nameEn || student.nameBn,
            feePlanId: dto.feePlanId,
            feePlanCode,
            feePlanVersion,
            period: dto.period,
            grossAmountPoisha: calculation.grossAmount,
            discountAmountPoisha: calculation.totalDiscountAmount,
            fineAmountPoisha: calculation.totalFineAmount,
            netAmountPoisha: calculation.netAmount,
            itemCount: calculation.items.length,
            willCreate: true,
          });
        }
      });

      return { previews };
    }

    // 4. Commit Generation inside an isolated transaction
    return this.tenantDb.run(tenantId, async (tx) => {
      let generatedCount = 0;
      let skippedCount = 0;
      let totalGrossPoisha = 0n;
      let totalNetPoisha = 0n;
      const createdInvoices = [];

      for (const student of targetStudents) {
        // Idempotency check: ensure student + period + feePlan is unique
        const existing = await tx.invoice.findUnique({
          where: {
            tenantId_studentId_feePlanId_period: {
              tenantId,
              studentId: student.id,
              feePlanId: dto.feePlanId,
              period: dto.period,
            },
          },
        });

        if (existing) {
          skippedCount++;
          continue;
        }

        let calculation = {
          grossAmount: 500000n,
          totalDiscountAmount: 0n,
          totalFineAmount: 0n,
          netAmount: 500000n,
          items: [
            {
              feeHeadId: crypto.randomUUID(),
              feeHeadName: 'Tuition Fee',
              grossAmount: 500000n,
              discountAmount: 0n,
              netAmount: 500000n,
            },
          ] as {
            feeHeadId: string;
            feeHeadName: string;
            grossAmount: bigint;
            discountAmount: bigint;
            fineAmount?: bigint | undefined;
            netAmount: bigint;
          }[],
        };

        if (this.feeStructurePublicApi) {
          const calc = await this.feeStructurePublicApi.calculateStudentFees(tenantId, {
            feePlanId: dto.feePlanId,
            studentId: student.id,
            levelId: student.currentLevelId || '',
            siblingCount: 0,
            roundingRule: 'HALF_UP',
            studentCategoryId: student.categoryId ?? undefined,
            dueDate: dto.dueDate,
          });
          if (calc) {
            calculation = {
              grossAmount: calc.grossAmount,
              totalDiscountAmount: calc.totalDiscountAmount,
              totalFineAmount: calc.totalFineAmount,
              netAmount: calc.netAmount,
              items: calc.items,
            };
          }
        }

        const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
        const invoiceNumber = `INV-${issueDate.getFullYear()}-${randomSuffix}`;

        const invoice = await tx.invoice.create({
          data: {
            tenantId,
            invoiceNumber,
            studentId: student.id,
            academicYearId: dto.academicYearId,
            feePlanId: dto.feePlanId,
            feePlanVersion,
            period: dto.period,
            title: `Fee Invoice - ${dto.period}`,
            issueDate,
            dueDate,
            currency: 'BDT',
            totalGrossAmount: calculation.grossAmount,
            totalDiscountAmount: calculation.totalDiscountAmount,
            totalFineAmount: calculation.totalFineAmount,
            totalNetAmount: calculation.netAmount,
            paidAmount: 0n,
            status: 'ISSUED',
          },
        });

        // Create itemized lines
        for (const item of calculation.items) {
          await tx.invoiceLine.create({
            data: {
              tenantId,
              invoiceId: invoice.id,
              feeHeadId: item.feeHeadId,
              feeHeadName: item.feeHeadName,
              grossAmount: item.grossAmount,
              discountAmount: item.discountAmount ?? 0n,
              fineAmount: 0n,
              netAmount: item.netAmount,
              paidAmount: 0n,
            },
          });
        }

        // Record initial immutable charge entry in student ledger
        await this.ledgerService.recordEntry(tx, {
          tenantId,
          studentId: student.id,
          invoiceId: invoice.id,
          entryType: 'INVOICE_CHARGE',
          direction: 'DEBIT',
          amountPoisha: calculation.netAmount,
          notes: `Invoice issued: ${invoice.invoiceNumber} (${dto.period})`,
        });

        generatedCount++;
        totalGrossPoisha += calculation.grossAmount;
        totalNetPoisha += calculation.netAmount;

        createdInvoices.push({
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          studentId: student.id,
          totalNetPoisha: calculation.netAmount,
        });

        if (principal) {
          await this.auditService.record(tx, {
            tenantId,
            userId: principal.userId,
            actorRole: principal.role,
            action: 'INVOICE_GENERATED',
            entityType: 'Invoice',
            entityId: invoice.id,
            newValues: {
              invoiceNumber: invoice.invoiceNumber,
              studentId: student.id,
              period: dto.period,
              totalNetAmount: String(calculation.netAmount),
            },
          });
        }
      }

      return {
        generatedCount,
        skippedCount,
        totalGrossPoisha,
        totalNetPoisha,
        invoices: createdInvoices,
      };
    });
  }

  /**
   * Retrieves an invoice by ID with line items, payments, and anti-IDOR guardian scoping.
   */
  async getInvoiceById(
    tenantId: string,
    invoiceId: string,
    principal?: AuthenticatedPrincipal,
  ): Promise<InvoiceSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { tenantId_id: { tenantId, id: invoiceId } },
        include: { lines: true },
      });

      if (!invoice) {
        throw new NotFoundException('Invoice not found');
      }

      // Anti-IDOR Scope Check: verify parent/student ownership
      const role = (principal?.role ?? '').toUpperCase();
      if (role === 'GUARDIAN') {
        if (this.guardiansPublicService) {
          const linkedStudentIds = await this.guardiansPublicService.getLinkedStudentIdsForGuardian(
            tenantId,
            principal!.userId,
          );
          if (!linkedStudentIds.includes(invoice.studentId)) {
            // Return 404 instead of 403 to prevent IDOR existence enumeration
            throw new NotFoundException('Invoice not found');
          }
        }
      } else if (role === 'STUDENT') {
        if (this.studentsPublicService) {
          const student = await this.studentsPublicService.getStudentByUserId(
            tenantId,
            principal!.userId,
          );
          if (!student || student.id !== invoice.studentId) {
            // Return 404 instead of 403 to prevent IDOR existence enumeration
            throw new NotFoundException('Invoice not found');
          }
        }
      }

      const balanceInfo = await this.ledgerService.getInvoiceLiveBalance(tx, tenantId, invoice.id);

      return {
        id: invoice.id,
        tenantId: invoice.tenantId,
        invoiceNumber: invoice.invoiceNumber,
        studentId: invoice.studentId,
        academicYearId: invoice.academicYearId,
        feePlanId: invoice.feePlanId,
        feePlanVersion: invoice.feePlanVersion,
        period: invoice.period,
        title: invoice.title,
        issueDate: invoice.issueDate.toISOString().substring(0, 10),
        dueDate: invoice.dueDate.toISOString().substring(0, 10),
        currency: invoice.currency,
        totalGrossPoisha: balanceInfo.totalGrossPoisha,
        totalDiscountPoisha: balanceInfo.totalDiscountPoisha,
        totalFinePoisha: balanceInfo.totalFinePoisha,
        totalNetPoisha: balanceInfo.totalNetPoisha,
        paidAmountPoisha: balanceInfo.paidAmountPoisha,
        dueAmountPoisha: balanceInfo.remainingDuePoisha,
        status: invoice.status as InvoiceSummary['status'],
        lines: invoice.lines.map((l) => ({
          id: l.id,
          feeHeadId: l.feeHeadId,
          feeHeadName: l.feeHeadName,
          grossAmountPoisha: l.grossAmount,
          discountAmountPoisha: l.discountAmount,
          fineAmountPoisha: l.fineAmount,
          netAmountPoisha: l.netAmount,
          paidAmountPoisha: l.paidAmount,
        })),
        createdAt: invoice.createdAt.toISOString(),
      };
    });
  }
}
