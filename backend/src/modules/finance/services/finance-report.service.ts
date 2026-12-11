import { Inject, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { GuardiansPublicService } from '../../guardians/guardians.public-api.js';
import type {
  DueListQueryDto,
  DefaulterQueryDto,
  DailyCollectionQueryDto,
  DueReportItem,
  DefaulterReportItem,
  DailyCollectionReportResponse,
} from '../finance.types.js';

@Injectable()
export class FinanceReportService {
  private readonly logger = new Logger(FinanceReportService.name);

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Optional()
    @Inject('GuardiansPublicService')
    private readonly guardiansPublicService?: GuardiansPublicService,
  ) {}

  /**
   * Generates a paginated list of unpaid and overdue invoices (due list).
   * Enforces guardian scoping: guardians can only access their own wards.
   * Unlinked accesses return 404 to eliminate IDOR enumeration.
   */
  async getDueList(
    tenantId: string,
    query: DueListQueryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{ items: DueReportItem[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(Math.max(1, query.limit || 20), 100);
    const skip = (page - 1) * limit;

    let allowedStudentIds: string[] | null = null;
    const isGuardian = principal.role === 'GUARDIAN';

    if (isGuardian) {
      if (this.guardiansPublicService) {
        allowedStudentIds = await this.guardiansPublicService.getLinkedStudentIdsForGuardian(
          tenantId,
          principal.userId,
        );
      } else {
        allowedStudentIds = [];
      }

      if (query.studentId && !allowedStudentIds.includes(query.studentId)) {
        throw new NotFoundException('Student not found.');
      }
    }

    const where: Record<string, unknown> = {
      tenantId,
      status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
    };

    if (query.studentId) {
      where.studentId = query.studentId;
    } else if (allowedStudentIds !== null) {
      where.studentId = { in: allowedStudentIds };
    }

    if (query.academicYearId) {
      where.academicYearId = query.academicYearId;
    }

    if (query.period) {
      where.period = query.period;
    }

    if (query.overdueOnly) {
      where.dueDate = { lt: new Date() };
    }

    if (query.levelId || query.sectionId) {
      where.student = {
        enrollments: {
          some: {
            status: 'ACTIVE',
            ...(query.levelId ? { levelId: query.levelId } : {}),
            ...(query.sectionId ? { sectionId: query.sectionId } : {}),
          },
        },
      };
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const [total, invoices] = await Promise.all([
        tx.invoice.count({ where }),
        tx.invoice.findMany({
          where,
          include: {
            student: {
              include: {
                enrollments: {
                  where: { status: 'ACTIVE' },
                  include: {
                    level: true,
                    section: true,
                  },
                  take: 1,
                },
              },
            },
          },
          orderBy: { dueDate: 'asc' },
          skip,
          take: limit,
        }),
      ]);

      const items: DueReportItem[] = invoices.map(
        (inv: {
          id: string;
          invoiceNumber: string;
          studentId: string;
          period: string;
          dueDate: Date;
          totalNetAmount: bigint;
          totalFineAmount: bigint;
          totalDiscountAmount: bigint;
          paidAmount: bigint;
          status: string;
          student: {
            studentCode: string;
            nameBn?: string | null;
            nameEn: string;
            enrollments: {
              level: { name: string };
              section?: { name: string } | null;
              rollNumber?: string | null;
            }[];
          };
        }) => {
          const enrollment = inv.student.enrollments[0] ?? null;
          const totalPayable = inv.totalNetAmount + inv.totalFineAmount - inv.totalDiscountAmount;
          const remainingDue = totalPayable > inv.paidAmount ? totalPayable - inv.paidAmount : 0n;

          return {
            invoiceId: inv.id,
            invoiceNumber: inv.invoiceNumber,
            studentId: inv.studentId,
            studentCode: inv.student.studentCode,
            studentName: inv.student.nameBn || inv.student.nameEn,
            levelName: enrollment?.level.name || 'N/A',
            sectionName: enrollment?.section?.name ?? null,
            rollNumber: enrollment?.rollNumber || 'N/A',
            period: inv.period,
            dueDate: inv.dueDate.toISOString().split('T')[0]!,
            totalAmountPoisha: inv.totalNetAmount.toString(),
            paidAmountPoisha: inv.paidAmount.toString(),
            remainingDuePoisha: remainingDue.toString(),
            status: inv.status,
          };
        },
      );

      return { items, total, page, limit };
    });
  }

  /**
   * Generates a defaulter report of students with overdue invoices.
   */
  async getDefaulterReport(
    tenantId: string,
    query: DefaulterQueryDto,
    _principal: AuthenticatedPrincipal,
  ): Promise<{ items: DefaulterReportItem[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(Math.max(1, query.limit || 20), 100);
    const skip = (page - 1) * limit;

    const daysThreshold = query.daysOverdueThreshold || 0;
    const cutoffDate = new Date(Date.now() - daysThreshold * 24 * 60 * 60 * 1000);

    const where: Record<string, unknown> = {
      tenantId,
      status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] },
      dueDate: { lt: cutoffDate },
    };

    if (query.academicYearId) {
      where.academicYearId = query.academicYearId;
    }

    if (query.levelId) {
      where.student = {
        enrollments: {
          some: {
            status: 'ACTIVE',
            levelId: query.levelId,
          },
        },
      };
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const [total, overdueInvoices] = await Promise.all([
        tx.invoice.count({ where }),
        tx.invoice.findMany({
          where,
          include: {
            student: {
              include: {
                enrollments: {
                  where: { status: 'ACTIVE' },
                  include: {
                    level: true,
                    section: true,
                  },
                  take: 1,
                },
              },
            },
          },
          orderBy: { dueDate: 'asc' },
          skip,
          take: limit,
        }),
      ]);

      const now = Date.now();
      const items: DefaulterReportItem[] = overdueInvoices.map(
        (inv: {
          studentId: string;
          dueDate: Date;
          totalNetAmount: bigint;
          totalFineAmount: bigint;
          totalDiscountAmount: bigint;
          paidAmount: bigint;
          student: {
            studentCode: string;
            nameBn?: string | null;
            nameEn: string;
            enrollments: {
              level: { name: string };
              section?: { name: string } | null;
              rollNumber?: string | null;
            }[];
          };
        }) => {
          const enrollment = inv.student.enrollments[0] ?? null;
          const totalPayable = inv.totalNetAmount + inv.totalFineAmount - inv.totalDiscountAmount;
          const remainingDue = totalPayable > inv.paidAmount ? totalPayable - inv.paidAmount : 0n;
          const diffMs = now - inv.dueDate.getTime();
          const daysOverdue = Math.max(0, Math.floor(diffMs / (24 * 60 * 60 * 1000)));

          return {
            studentId: inv.studentId,
            studentCode: inv.student.studentCode,
            studentName: inv.student.nameBn || inv.student.nameEn,
            levelName: enrollment?.level.name || 'N/A',
            sectionName: enrollment?.section?.name ?? null,
            rollNumber: enrollment?.rollNumber || 'N/A',
            overdueInvoiceCount: 1,
            totalOverduePoisha: remainingDue.toString(),
            daysOverdue,
          };
        },
      );

      return { items, total, page, limit };
    });
  }

  /**
   * Generates daily collection breakdown per payment method and accountant.
   */
  async getDailyCollectionReport(
    tenantId: string,
    query: DailyCollectionQueryDto,
  ): Promise<DailyCollectionReportResponse> {
    const targetDate = query.date
      ? query.date.split('T')[0]!
      : new Date().toISOString().split('T')[0]!;
    const startOfDay = new Date(`${targetDate}T00:00:00.000Z`);
    const endOfDay = new Date(`${targetDate}T23:59:59.999Z`);

    const where: Record<string, unknown> = {
      tenantId,
      status: 'COMPLETED',
      paidAt: {
        gte: startOfDay,
        lte: endOfDay,
      },
    };

    if (query.accountantId) {
      where.receivedById = query.accountantId;
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const payments = await tx.payment.findMany({
        where,
        orderBy: { paidAt: 'asc' },
      });

      let totalCollected = 0n;
      const byMethod: Record<string, bigint> = {
        CASH: 0n,
        BANK_TRANSFER: 0n,
        BKASH_MANUAL: 0n,
        NAGAD_MANUAL: 0n,
        CARD: 0n,
        OTHER: 0n,
      };
      const byAccountantMap: Record<string, { totalPoisha: bigint; count: number }> = {};

      for (const p of payments) {
        const amt = p.amount;
        totalCollected += amt;

        const m = p.paymentMethod in byMethod ? p.paymentMethod : 'OTHER';
        byMethod[m] = (byMethod[m] || 0n) + amt;

        if (!byAccountantMap[p.receivedById]) {
          byAccountantMap[p.receivedById] = { totalPoisha: 0n, count: 0 };
        }
        byAccountantMap[p.receivedById]!.totalPoisha += amt;
        byAccountantMap[p.receivedById]!.count += 1;
      }

      // Check cash book closing status
      const targetDateObj = new Date(`${targetDate}T00:00:00.000Z`);
      const closings = await tx.cashBookClosing.findMany({
        where: {
          tenantId,
          date: targetDateObj,
          ...(query.accountantId ? { accountantId: query.accountantId } : {}),
        },
      });

      const isDayClosed =
        closings.length > 0 && closings.every((c: { isClosed: boolean }) => c.isClosed);

      return {
        date: targetDate,
        totalCollectedPoisha: totalCollected.toString(),
        totalTransactions: payments.length,
        isDayClosed,
        byMethod: {
          CASH: byMethod.CASH!.toString(),
          BANK_TRANSFER: byMethod.BANK_TRANSFER!.toString(),
          BKASH_MANUAL: byMethod.BKASH_MANUAL!.toString(),
          NAGAD_MANUAL: byMethod.NAGAD_MANUAL!.toString(),
          CARD: byMethod.CARD!.toString(),
          OTHER: byMethod.OTHER!.toString(),
        },
        byAccountant: Object.entries(byAccountantMap).map(([accountantId, val]) => ({
          accountantId,
          totalCollectedPoisha: val.totalPoisha.toString(),
          transactionCount: val.count,
        })),
      };
    });
  }
}
