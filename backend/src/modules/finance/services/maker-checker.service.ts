import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { StudentLedgerService } from './student-ledger.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  CreateAdjustmentRequestDto,
  ReviewAdjustmentDto,
  AdjustmentRequestResponse,
} from '../finance.types.js';

@Injectable()
export class MakerCheckerService {
  private readonly logger = new Logger(MakerCheckerService.name);

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(StudentLedgerService)
    private readonly studentLedgerService: StudentLedgerService,
  ) {}

  /**
   * Submits a maker-checker request for a discount/waiver or a refund.
   */
  async createAdjustmentRequest(
    tenantId: string,
    dto: CreateAdjustmentRequestDto,
    principal: AuthenticatedPrincipal,
  ): Promise<AdjustmentRequestResponse> {
    const amountPoisha = BigInt(dto.amountPoisha);
    if (amountPoisha <= 0n) {
      throw new BadRequestException('Adjustment amount must be strictly greater than zero.');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: dto.invoiceId,
          },
        },
      });

      if (!invoice) {
        throw new NotFoundException('Invoice not found.');
      }

      if (dto.type === 'DISCOUNT_WAIVER') {
        const liveBalance = await this.studentLedgerService.getInvoiceLiveBalance(
          tx,
          tenantId,
          invoice.id,
        );
        if (amountPoisha > liveBalance.remainingDuePoisha) {
          throw new BadRequestException(
            `Requested discount waiver (${amountPoisha.toString()} poisha) exceeds remaining due (${liveBalance.remainingDuePoisha.toString()} poisha).`,
          );
        }
      } else if (dto.type === 'REFUND') {
        if (dto.paymentId) {
          const payment = await tx.payment.findUnique({
            where: {
              tenantId_id: {
                tenantId,
                id: dto.paymentId,
              },
            },
          });
          if (!payment) {
            throw new NotFoundException('Payment not found.');
          }
          if (amountPoisha > payment.amount) {
            throw new BadRequestException(
              `Refund amount (${amountPoisha.toString()}) exceeds payment amount (${payment.amount.toString()}).`,
            );
          }
        } else {
          if (amountPoisha > invoice.paidAmount) {
            throw new BadRequestException(
              `Refund amount (${amountPoisha.toString()}) exceeds invoice paid amount (${invoice.paidAmount.toString()}).`,
            );
          }
        }
      }

      const created = await tx.adjustmentRequest.create({
        data: {
          tenantId,
          invoiceId: invoice.id,
          studentId: invoice.studentId,
          type: dto.type,
          amount: amountPoisha,
          status: 'PENDING',
          reason: dto.paymentId ? `[Payment:${dto.paymentId}] ${dto.reason}` : dto.reason,
          requestedById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ADJUSTMENT_REQUESTED',
        entityType: 'AdjustmentRequest',
        entityId: created.id,
        newValues: {
          type: created.type,
          invoiceId: invoice.id,
          amountPoisha: amountPoisha.toString(),
          reason: dto.reason,
        },
      });

      return {
        id: created.id,
        invoiceId: created.invoiceId,
        paymentId: dto.paymentId ?? null,
        type: created.type,
        amountPoisha: created.amount.toString(),
        status: created.status,
        reason: created.reason,
        requestedById: created.requestedById,
        reviewedById: created.reviewedById,
        reviewNote: created.reviewNote,
        createdAt: created.createdAt.toISOString(),
        reviewedAt: created.reviewedAt ? created.reviewedAt.toISOString() : null,
      };
    });
  }

  /**
   * Reviews (approves or rejects) an adjustment request adhering to strict maker-checker rules:
   * Requester cannot review/approve their own request!
   */
  async reviewAdjustmentRequest(
    tenantId: string,
    requestId: string,
    dto: ReviewAdjustmentDto,
    principal: AuthenticatedPrincipal,
  ): Promise<AdjustmentRequestResponse> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const request = await tx.adjustmentRequest.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: requestId,
          },
        },
      });

      if (!request) {
        throw new NotFoundException('Adjustment request not found.');
      }

      if (request.status !== 'PENDING') {
        throw new ConflictException(
          `Adjustment request has already been ${request.status.toLowerCase()}.`,
        );
      }

      // Strict Maker-Checker Rule
      if (principal.userId === request.requestedById) {
        throw new ForbiddenException(
          'Maker-checker rule violation: Requester cannot approve or reject their own adjustment request.',
        );
      }

      const reviewedAt = new Date();

      if (dto.status === 'REJECTED') {
        const rejected = await tx.adjustmentRequest.update({
          where: { tenantId_id: { tenantId, id: request.id } },
          data: {
            status: 'REJECTED',
            reviewedById: principal.userId,
            reviewNote: dto.reviewNote ?? null,
            reviewedAt,
          },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'ADJUSTMENT_REJECTED',
          entityType: 'AdjustmentRequest',
          entityId: request.id,
          newValues: {
            reviewNote: dto.reviewNote,
          },
        });

        return {
          id: rejected.id,
          invoiceId: rejected.invoiceId,
          paymentId: null,
          type: rejected.type,
          amountPoisha: rejected.amount.toString(),
          status: rejected.status,
          reason: rejected.reason,
          requestedById: rejected.requestedById,
          reviewedById: rejected.reviewedById,
          reviewNote: rejected.reviewNote,
          createdAt: rejected.createdAt.toISOString(),
          reviewedAt: rejected.reviewedAt ? rejected.reviewedAt.toISOString() : null,
        };
      }

      // Approved: execute adjustment inside transaction
      const invoice = await tx.invoice.findUniqueOrThrow({
        where: { tenantId_id: { tenantId, id: request.invoiceId } },
      });

      if (request.type === 'DISCOUNT_WAIVER') {
        // Re-validate against current live remaining due balance to prevent overdraft/over-discount races
        const liveBalance = await this.studentLedgerService.getInvoiceLiveBalance(
          tx,
          tenantId,
          invoice.id,
        );
        if (request.amount > liveBalance.remainingDuePoisha) {
          throw new BadRequestException(
            `Cannot approve discount waiver: requested amount (${request.amount.toString()} poisha) exceeds current live remaining due (${liveBalance.remainingDuePoisha.toString()} poisha).`,
          );
        }

        // Append ledger entry (CREDIT reduces student's net due balance)
        await this.studentLedgerService.recordEntry(tx, {
          tenantId,
          studentId: invoice.studentId,
          invoiceId: invoice.id,
          entryType: 'DISCOUNT_WAIVER',
          direction: 'CREDIT',
          amountPoisha: request.amount,
          description: `Approved discount waiver: ${request.reason}`,
          createdBy: principal.userId,
        });

        const newDiscount = invoice.totalDiscountAmount + request.amount;
        const totalPayable = invoice.totalNetAmount + invoice.totalFineAmount - newDiscount;
        const newStatus =
          invoice.paidAmount >= totalPayable
            ? 'PAID'
            : invoice.paidAmount > 0n
              ? 'PARTIALLY_PAID'
              : invoice.status;

        await tx.invoice.update({
          where: { tenantId_id: { tenantId, id: invoice.id } },
          data: {
            totalDiscountAmount: newDiscount,
            status: newStatus,
          },
        });
      } else if (request.type === 'REFUND') {
        // Re-validate against current live invoice paidAmount to prevent double-refund overdraft
        if (request.amount > invoice.paidAmount) {
          throw new BadRequestException(
            `Cannot approve refund: requested amount (${request.amount.toString()} poisha) exceeds current invoice paid amount (${invoice.paidAmount.toString()} poisha).`,
          );
        }

        // Refund reverses payment: appends ledger DEBIT entry
        await this.studentLedgerService.recordEntry(tx, {
          tenantId,
          studentId: invoice.studentId,
          invoiceId: invoice.id,
          entryType: 'REFUND',
          direction: 'DEBIT',
          amountPoisha: request.amount,
          description: `Approved refund: ${request.reason}`,
          createdBy: principal.userId,
        });

        const newPaid =
          invoice.paidAmount >= request.amount ? invoice.paidAmount - request.amount : 0n;

        const totalPayable =
          invoice.totalNetAmount + invoice.totalFineAmount - invoice.totalDiscountAmount;
        const newStatus =
          newPaid >= totalPayable ? 'PAID' : newPaid > 0n ? 'PARTIALLY_PAID' : 'ISSUED';

        await tx.invoice.update({
          where: { tenantId_id: { tenantId, id: invoice.id } },
          data: {
            paidAmount: newPaid,
            status: newStatus,
          },
        });
      }

      const updatedRequest = await tx.adjustmentRequest.update({
        where: { tenantId_id: { tenantId, id: request.id } },
        data: {
          status: 'APPROVED',
          reviewedById: principal.userId,
          reviewNote: dto.reviewNote ?? null,
          reviewedAt,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ADJUSTMENT_APPROVED',
        entityType: 'AdjustmentRequest',
        entityId: request.id,
        newValues: {
          type: request.type,
          amountPoisha: request.amount.toString(),
          reviewNote: dto.reviewNote,
        },
      });

      return {
        id: updatedRequest.id,
        invoiceId: updatedRequest.invoiceId,
        paymentId: null,
        type: updatedRequest.type,
        amountPoisha: updatedRequest.amount.toString(),
        status: updatedRequest.status,
        reason: updatedRequest.reason,
        requestedById: updatedRequest.requestedById,
        reviewedById: updatedRequest.reviewedById,
        reviewNote: updatedRequest.reviewNote,
        createdAt: updatedRequest.createdAt.toISOString(),
        reviewedAt: updatedRequest.reviewedAt ? updatedRequest.reviewedAt.toISOString() : null,
      };
    });
  }

  /**
   * Lists adjustment requests for the tenant.
   */
  async listAdjustmentRequests(
    tenantId: string,
    status?: 'PENDING' | 'APPROVED' | 'REJECTED',
  ): Promise<AdjustmentRequestResponse[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const list = await tx.adjustmentRequest.findMany({
        where: {
          tenantId,
          ...(status ? { status } : {}),
        },
        include: {
          student: { select: { nameEn: true, nameBn: true, studentCode: true } },
          invoice: { select: { invoiceNumber: true, period: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });

      return list.map((r) => {
        const withRelations = r as typeof r & {
          student?: {
            nameEn?: string | null;
            nameBn?: string | null;
            studentCode?: string | null;
          } | null;
          invoice?: { invoiceNumber?: string | null } | null;
        };
        return {
          id: r.id,
          invoiceId: r.invoiceId,
          ...(withRelations.invoice?.invoiceNumber
            ? { invoiceNumber: withRelations.invoice.invoiceNumber }
            : {}),
          ...(withRelations.student
            ? {
                studentName:
                  withRelations.student.nameEn || withRelations.student.nameBn || undefined,
                studentCode: withRelations.student.studentCode ?? undefined,
              }
            : {}),
          paymentId: null,
          type: r.type,
          amountPoisha: r.amount.toString(),
          status: r.status,
          reason: r.reason,
          requestedById: r.requestedById,
          reviewedById: r.reviewedById,
          reviewNote: r.reviewNote,
          createdAt: r.createdAt.toISOString(),
          reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
        };
      });
    });
  }
}
