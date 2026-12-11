import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { CreateEmployeeLoanDto } from '../dto/employee-loan.dto.js';
import type { EmployeeLoan, EmployeeLoanRepayment } from '@prisma/client';

const FINANCE_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'HEADMASTER',
  'ACCOUNTANT',
  'FINANCE_OFFICER',
]);

@Injectable()
export class EmployeeLoanService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  private serializeLoan<T extends EmployeeLoan>(loan: T): T {
    return {
      ...loan,
      principalAmount: loan.principalAmount?.toString() as unknown as T['principalAmount'],
      totalRepayable: loan.totalRepayable?.toString() as unknown as T['totalRepayable'],
      monthlyInstallment: loan.monthlyInstallment?.toString() as unknown as T['monthlyInstallment'],
      remainingBalance: loan.remainingBalance?.toString() as unknown as T['remainingBalance'],
      ...('repayments' in loan && Array.isArray((loan as { repayments?: unknown[] }).repayments)
        ? {
            repayments: (loan as { repayments: Array<Record<string, unknown>> }).repayments.map(
              (rep) => ({
                ...rep,
                amount:
                  rep.amount !== undefined && rep.amount !== null ? String(rep.amount) : rep.amount,
              }),
            ),
          }
        : {}),
    };
  }

  /**
   * Creates a new loan or advance for an employee.
   */
  async createLoan(
    tenantId: string,
    dto: CreateEmployeeLoanDto,
    principal: AuthenticatedPrincipal,
  ): Promise<EmployeeLoan> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const teacher = await tx.teacher.findFirst({
        where: { tenantId, id: dto.teacherId },
      });

      if (!teacher) {
        throw new NotFoundException(`Teacher ${dto.teacherId} not found`);
      }

      const principalBig = BigInt(dto.principalAmountMinorUnits);
      const installmentBig = BigInt(dto.monthlyInstallmentMinorUnits);

      const loan = await tx.employeeLoan.create({
        data: {
          tenantId,
          teacherId: dto.teacherId,
          loanType: dto.loanType,
          principalAmount: principalBig,
          totalRepayable: principalBig, // 0% interest for institutional loans
          monthlyInstallment: installmentBig,
          totalInstallments: dto.totalInstallments,
          paidInstallments: 0,
          remainingBalance: principalBig,
          status: 'ACTIVE',
          reason: dto.reason ?? null,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'EMPLOYEE_LOAN_CREATED',
        entityType: 'EMPLOYEE_LOAN',
        entityId: loan.id,
        newValues: {
          teacherId: dto.teacherId,
          loanType: dto.loanType,
          principalAmountMinorUnits: dto.principalAmountMinorUnits,
          monthlyInstallmentMinorUnits: dto.monthlyInstallmentMinorUnits,
          totalInstallments: dto.totalInstallments,
        },
      });

      return this.serializeLoan(loan);
    });
  }

  /**
   * Records repayment of a loan installment (called during payroll finalization or manual payment).
   */
  async recordRepayment(
    tx: TenantTx,
    tenantId: string,
    loanId: string,
    amountMinorUnits: bigint,
    payrollRunItemId?: string,
    notes?: string,
  ): Promise<EmployeeLoanRepayment> {
    const loan = await tx.employeeLoan.findFirst({
      where: { tenantId, id: loanId },
    });

    if (!loan) {
      throw new NotFoundException(`Loan ${loanId} not found`);
    }

    const newBalance =
      loan.remainingBalance > amountMinorUnits ? loan.remainingBalance - amountMinorUnits : 0n;

    const newPaidInstallments = loan.paidInstallments + 1;
    const isPaidOff = newBalance === 0n;

    await tx.employeeLoan.update({
      where: { tenantId_id: { tenantId, id: loanId } },
      data: {
        remainingBalance: newBalance,
        paidInstallments: newPaidInstallments,
        status: isPaidOff ? 'PAID_OFF' : 'ACTIVE',
      },
    });

    return tx.employeeLoanRepayment.create({
      data: {
        tenantId,
        loanId,
        payrollRunItemId: payrollRunItemId ?? null,
        amount: amountMinorUnits,
        repaymentDate: new Date(),
        notes: notes ?? null,
      },
    });
  }

  /**
   * Lists loans for a specific teacher.
   * RESTRICTED DATA: Enforces strict ownership. Non-finance users can ONLY view their own loans.
   * Logs access to salary_view_logs.
   */
  async listTeacherLoans(
    tenantId: string,
    teacherId: string,
    principal?: AuthenticatedPrincipal,
    reqMeta?: { ip?: string | undefined; userAgent?: string | undefined },
  ): Promise<EmployeeLoan[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const teacher = await tx.teacher.findFirst({
        where: { tenantId, id: teacherId },
      });

      if (!teacher) {
        throw new NotFoundException(`Teacher ${teacherId} not found`);
      }

      if (principal) {
        const isPrivileged = FINANCE_ROLES.has(principal.role);
        const isSelf = teacher.userId === principal.userId;

        if (!isPrivileged && !isSelf) {
          throw new ForbiddenException(
            'Access denied: You are not authorized to view loan records for this employee',
          );
        }

        // Log access to restricted view log table
        await tx.salaryViewLog.create({
          data: {
            tenantId,
            viewerUserId: principal.userId,
            targetTeacherId: teacherId,
            action: 'VIEW_EMPLOYEE_LOANS',
            ipAddress: reqMeta?.ip ?? null,
            userAgent: reqMeta?.userAgent ?? null,
          },
        });
      }

      const loans = await tx.employeeLoan.findMany({
        where: { tenantId, teacherId },
        include: { repayments: true },
        orderBy: { disbursedAt: 'desc' },
      });
      return loans.map((l) => this.serializeLoan(l));
    });
  }
}
