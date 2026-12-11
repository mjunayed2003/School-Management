import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { CipherService } from '../../../core/security/cipher.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { EmployeeLoanService } from './employee-loan.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { AddAdjustmentEntryDto, DraftPayrollRunDto } from '../dto/payroll-run.dto.js';
import type { DecryptedPayrollItemView, DecryptedSalaryComponents } from '../payroll.types.js';
import type { PayrollRun, PayrollRunItem } from '@prisma/client';

@Injectable()
export class PayrollRunService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(CipherService)
    private readonly cipherService: CipherService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(EmployeeLoanService)
    private readonly loanService: EmployeeLoanService,
  ) {}

  private serializeRun<T extends PayrollRun>(run: T): T {
    return {
      ...run,
      totalGrossSalary:
        run.totalGrossSalary !== undefined && run.totalGrossSalary !== null
          ? (run.totalGrossSalary.toString() as unknown as T['totalGrossSalary'])
          : run.totalGrossSalary,
      totalDeductions:
        run.totalDeductions !== undefined && run.totalDeductions !== null
          ? (run.totalDeductions.toString() as unknown as T['totalDeductions'])
          : run.totalDeductions,
      totalNetSalary:
        run.totalNetSalary !== undefined && run.totalNetSalary !== null
          ? (run.totalNetSalary.toString() as unknown as T['totalNetSalary'])
          : run.totalNetSalary,
    };
  }

  private serializeRunItem<T extends PayrollRunItem>(item: T): T {
    return {
      ...item,
      adjustmentAmount:
        item.adjustmentAmount !== undefined && item.adjustmentAmount !== null
          ? (item.adjustmentAmount.toString() as unknown as T['adjustmentAmount'])
          : item.adjustmentAmount,
    };
  }

  /**
   * Initializes a monthly payroll run draft.
   */
  async draftRun(
    tenantId: string,
    dto: DraftPayrollRunDto,
    principal: AuthenticatedPrincipal,
  ): Promise<PayrollRun> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.payrollRun.findUnique({
        where: {
          tenantId_year_month: {
            tenantId,
            year: dto.year,
            month: dto.month,
          },
        },
      });

      if (existing) {
        throw new ConflictException(
          `Payroll run for ${dto.month}/${dto.year} already exists (status: ${existing.status})`,
        );
      }

      const created = await tx.payrollRun.create({
        data: {
          tenantId,
          year: dto.year,
          month: dto.month,
          title: dto.title,
          status: 'DRAFT',
          totalGrossSalary: 0n,
          totalDeductions: 0n,
          totalNetSalary: 0n,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'PAYROLL_RUN_DRAFTED',
        entityType: 'PAYROLL_RUN',
        entityId: created.id,
        newValues: {
          year: dto.year,
          month: dto.month,
          title: dto.title,
        },
      });

      return this.serializeRun(created);
    });
  }

  /**
   * Calculates monthly payroll items for all active employees.
   * Incorporates attendance/leave deductions and active loan installments.
   */
  async calculateRun(
    tenantId: string,
    runId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<PayrollRun> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const run = await tx.payrollRun.findFirst({
        where: { tenantId, id: runId },
      });

      if (!run) {
        throw new NotFoundException(`Payroll run ${runId} not found`);
      }

      if (run.status === 'FINALIZED') {
        throw new BadRequestException('Cannot recalculate a finalized payroll run');
      }

      // Fetch all active salary assignments
      const assignments = await tx.employeeSalaryAssignment.findMany({
        where: { tenantId, isActive: true },
        include: { teacher: true },
      });

      if (assignments.length === 0) {
        throw new BadRequestException('No active employee salary assignments found to process');
      }

      const daysInMonth = new Date(run.year, run.month, 0).getDate();
      const monthStart = new Date(Date.UTC(run.year, run.month - 1, 1));
      const monthEnd = new Date(Date.UTC(run.year, run.month, 0, 23, 59, 59, 999));

      let runGrossSum = 0n;
      let runDeductionsSum = 0n;
      let runNetSum = 0n;

      // Delete previous unfinalized items if recalculating
      await tx.payrollRunItem.deleteMany({
        where: { tenantId, payrollRunId: runId },
      });

      for (const assignment of assignments) {
        const baseSalary = parseInt(this.cipherService.decrypt(assignment.baseSalaryCipher), 10);
        const allowances: Array<{ name: string; amountMinorUnits: number }> = JSON.parse(
          this.cipherService.decrypt(assignment.allowancesCipher),
        );
        const deductions: Array<{ name: string; amountMinorUnits: number }> = JSON.parse(
          this.cipherService.decrypt(assignment.deductionsCipher),
        );

        // 1. Attendance & Leave Deductions
        // Count unexcused absences
        const absentCount = await tx.staffAttendanceRecord.count({
          where: {
            tenantId,
            teacherId: assignment.teacherId,
            status: 'ABSENT',
            date: { gte: monthStart, lte: monthEnd },
          },
        });

        // Count approved unpaid leave days
        const unpaidLeaveRequests = await tx.staffLeaveRequest.findMany({
          where: {
            tenantId,
            teacherId: assignment.teacherId,
            status: 'APPROVED',
            leaveType: { isPaid: false },
            startDate: { lte: monthEnd },
            endDate: { gte: monthStart },
          },
        });

        const unpaidDays =
          unpaidLeaveRequests.reduce((sum, req) => sum + req.totalDays, 0) + absentCount;
        const attendanceDeduction =
          unpaidDays > 0 ? Math.floor((baseSalary / daysInMonth) * unpaidDays) : 0;

        // 2. Active Loan Installment Deduction
        const activeLoan = await tx.employeeLoan.findFirst({
          where: { tenantId, teacherId: assignment.teacherId, status: 'ACTIVE' },
        });

        let loanDeduction = 0;
        if (activeLoan && activeLoan.remainingBalance > 0n) {
          const installmentNum = Number(activeLoan.monthlyInstallment);
          const balanceNum = Number(activeLoan.remainingBalance);
          loanDeduction = Math.min(installmentNum, balanceNum);
        }

        // 3. Totals
        const totalAllowances = allowances.reduce((acc, a) => acc + a.amountMinorUnits, 0);
        const fixedDeductions = deductions.reduce((acc, d) => acc + d.amountMinorUnits, 0);

        const grossSalary = baseSalary + totalAllowances;
        const totalDeductions = fixedDeductions + attendanceDeduction + loanDeduction;
        const netSalary = Math.max(0, grossSalary - totalDeductions);

        const components: DecryptedSalaryComponents = {
          basic: baseSalary,
          allowances: allowances.map((a) => ({ name: a.name, amount: a.amountMinorUnits })),
          deductions: deductions.map((d) => ({ name: d.name, amount: d.amountMinorUnits })),
          attendanceDeduction,
          loanDeduction,
          adjustments: 0,
          grossSalary,
          totalDeductions,
          netSalary,
        };

        // 4. Encrypt sensitive figures into ciphertext
        const grossSalaryCipher = this.cipherService.encrypt(grossSalary.toString());
        const totalDeductionsCipher = this.cipherService.encrypt(totalDeductions.toString());
        const netSalaryCipher = this.cipherService.encrypt(netSalary.toString());
        const componentsCipher = this.cipherService.encrypt(JSON.stringify(components));

        // 5. Persist item
        await tx.payrollRunItem.create({
          data: {
            tenantId,
            payrollRunId: runId,
            teacherId: assignment.teacherId,
            grossSalaryCipher,
            totalDeductionsCipher,
            netSalaryCipher,
            componentsCipher,
            unpaidLeaveDays: unpaidDays,
            absentDays: absentCount,
            paymentMethod: assignment.paymentMethod,
            status: 'DRAFT',
            adjustmentAmount: 0n,
          },
        });

        runGrossSum += BigInt(grossSalary);
        runDeductionsSum += BigInt(totalDeductions);
        runNetSum += BigInt(netSalary);
      }

      // Update run status to REVIEW and record preparer
      const updatedRun = await tx.payrollRun.update({
        where: { tenantId_id: { tenantId, id: runId } },
        data: {
          status: 'REVIEW',
          preparerId: principal.userId,
          preparedAt: new Date(),
          totalGrossSalary: runGrossSum,
          totalDeductions: runDeductionsSum,
          totalNetSalary: runNetSum,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'PAYROLL_RUN_CALCULATED',
        entityType: 'PAYROLL_RUN',
        entityId: runId,
        newValues: {
          itemCount: assignments.length,
          status: 'REVIEW',
        },
      });

      return this.serializeRun(updatedRun);
    });
  }

  /**
   * Approves a calculated payroll run.
   * STRICT TWO-PERSON RULE: Preparer cannot approve their own run.
   */
  async approveRun(
    tenantId: string,
    runId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<PayrollRun> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const run = await tx.payrollRun.findFirst({
        where: { tenantId, id: runId },
      });

      if (!run) {
        throw new NotFoundException(`Payroll run ${runId} not found`);
      }

      if (run.status !== 'REVIEW') {
        throw new BadRequestException(
          `Cannot approve payroll run in ${run.status} status. Run must be in REVIEW status.`,
        );
      }

      // Two-person rule enforcement
      if (run.preparerId && run.preparerId === principal.userId) {
        throw new BadRequestException(
          'Two-person rule violation: The preparer of a payroll run cannot approve their own run. An independent administrative reviewer is required.',
        );
      }

      const updated = await tx.payrollRun.update({
        where: { tenantId_id: { tenantId, id: runId } },
        data: {
          status: 'APPROVED',
          approverId: principal.userId,
          approvedAt: new Date(),
        },
      });

      await tx.payrollRunItem.updateMany({
        where: { tenantId, payrollRunId: runId },
        data: { status: 'APPROVED' },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'PAYROLL_RUN_APPROVED',
        entityType: 'PAYROLL_RUN',
        entityId: runId,
        newValues: {
          status: 'APPROVED',
          approverId: principal.userId,
        },
      });

      return this.serializeRun(updated);
    });
  }

  /**
   * Finalizes an approved payroll run.
   * FINALIZED RUNS ARE PERMANENTLY IMMUTABLE.
   * Applies loan installment payments.
   */
  async finalizeRun(
    tenantId: string,
    runId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<PayrollRun> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const run = await tx.payrollRun.findFirst({
        where: { tenantId, id: runId },
        include: { items: true },
      });

      if (!run) {
        throw new NotFoundException(`Payroll run ${runId} not found`);
      }

      if (run.status === 'FINALIZED') {
        throw new BadRequestException('Payroll run is already finalized and cannot be modified');
      }

      if (run.status !== 'APPROVED') {
        throw new BadRequestException(
          `Cannot finalize payroll run in ${run.status} status. Run must be APPROVED first.`,
        );
      }

      // Two-person rule enforcement: Preparer cannot finalize their own run
      if (run.preparerId && run.preparerId === principal.userId) {
        throw new BadRequestException(
          'Two-person rule violation: The preparer of a payroll run cannot finalize their own run. An independent administrative reviewer is required.',
        );
      }

      // Record loan repayments for items that had loan installment deductions
      for (const item of run.items) {
        const components: DecryptedSalaryComponents = JSON.parse(
          this.cipherService.decrypt(item.componentsCipher),
        );

        if (components.loanDeduction > 0) {
          const activeLoan = await tx.employeeLoan.findFirst({
            where: { tenantId, teacherId: item.teacherId, status: 'ACTIVE' },
          });

          if (activeLoan) {
            await this.loanService.recordRepayment(
              tx,
              tenantId,
              activeLoan.id,
              BigInt(components.loanDeduction),
              item.id,
              `Payroll run deduction for ${run.month}/${run.year}`,
            );
          }
        }
      }

      // Mark finalized
      const updated = await tx.payrollRun.update({
        where: { tenantId_id: { tenantId, id: runId } },
        data: {
          status: 'FINALIZED',
          finalizedById: principal.userId,
          finalizedAt: new Date(),
        },
      });

      await tx.payrollRunItem.updateMany({
        where: { tenantId, payrollRunId: runId },
        data: { status: 'PAID' },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'PAYROLL_RUN_FINALIZED',
        entityType: 'PAYROLL_RUN',
        entityId: runId,
        newValues: {
          status: 'FINALIZED',
          finalizedById: principal.userId,
        },
      });

      return this.serializeRun(updated);
    });
  }

  /**
   * Adds an adjustment entry to an employee's line in the payroll run.
   * REJECTED IF RUN IS FINALIZED.
   */
  async addAdjustmentEntry(
    tenantId: string,
    runId: string,
    dto: AddAdjustmentEntryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<PayrollRunItem> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const run = await tx.payrollRun.findFirst({
        where: { tenantId, id: runId },
      });

      if (!run) {
        throw new NotFoundException(`Payroll run ${runId} not found`);
      }

      // Immutability check
      if (run.status === 'FINALIZED') {
        throw new BadRequestException(
          'Finalized payroll runs are strictly immutable. Corrections must be handled by an adjustment entry in a subsequent payroll run.',
        );
      }

      const item = await tx.payrollRunItem.findUnique({
        where: {
          tenantId_payrollRunId_teacherId: {
            tenantId,
            payrollRunId: runId,
            teacherId: dto.teacherId,
          },
        },
      });

      if (!item) {
        throw new NotFoundException(
          `Payroll line item for teacher ${dto.teacherId} in run ${runId} not found`,
        );
      }

      // Recalculate components with adjustment
      const components: DecryptedSalaryComponents = JSON.parse(
        this.cipherService.decrypt(item.componentsCipher),
      );

      const oldAdj = Number(item.adjustmentAmount);
      const newAdj = dto.adjustmentAmountMinorUnits;
      const netDiff = newAdj - oldAdj;

      components.adjustments = newAdj;
      components.netSalary = Math.max(0, components.netSalary + netDiff);

      const netSalaryCipher = this.cipherService.encrypt(components.netSalary.toString());
      const componentsCipher = this.cipherService.encrypt(JSON.stringify(components));

      const updatedItem = await tx.payrollRunItem.update({
        where: { tenantId_id: { tenantId, id: item.id } },
        data: {
          adjustmentAmount: BigInt(newAdj),
          adjustmentReason: dto.adjustmentReason,
          netSalaryCipher,
          componentsCipher,
        },
      });

      // Update run total net
      await tx.payrollRun.update({
        where: { tenantId_id: { tenantId, id: runId } },
        data: {
          totalNetSalary: { increment: BigInt(netDiff) },
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'PAYROLL_ADJUSTMENT_ADDED',
        entityType: 'PAYROLL_RUN_ITEM',
        entityId: item.id,
        newValues: {
          teacherId: dto.teacherId,
          adjustmentAmountMinorUnits: newAdj,
          reason: dto.adjustmentReason,
        },
      });

      return this.serializeRunItem(updatedItem);
    });
  }

  /**
   * Retrieves decrypted view of all items in a payroll run.
   * RESTRICTED DATA: Logs every view to salary_view_logs.
   */
  async getRunDetails(
    tenantId: string,
    runId: string,
    principal: AuthenticatedPrincipal,
    reqMeta?: { ip?: string | undefined; userAgent?: string | undefined },
  ): Promise<{ run: PayrollRun; items: DecryptedPayrollItemView[] }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const run = await tx.payrollRun.findFirst({
        where: { tenantId, id: runId },
        include: {
          items: {
            include: { teacher: true },
          },
        },
      });

      if (!run) {
        throw new NotFoundException(`Payroll run ${runId} not found`);
      }

      // Log access to restricted view log table
      await tx.salaryViewLog.create({
        data: {
          tenantId,
          viewerUserId: principal.userId,
          payrollRunId: runId,
          action: 'VIEW_PAYROLL_RUN',
          ipAddress: reqMeta?.ip ?? null,
          userAgent: reqMeta?.userAgent ?? null,
        },
      });

      const decryptedItems: DecryptedPayrollItemView[] = run.items.map((item) => {
        const grossSalary = parseInt(this.cipherService.decrypt(item.grossSalaryCipher), 10);
        const totalDeductions = parseInt(
          this.cipherService.decrypt(item.totalDeductionsCipher),
          10,
        );
        const netSalary = parseInt(this.cipherService.decrypt(item.netSalaryCipher), 10);
        const components = JSON.parse(this.cipherService.decrypt(item.componentsCipher));

        return {
          id: item.id,
          payrollRunId: item.payrollRunId,
          teacherId: item.teacherId,
          teacherNameBn: item.teacher.nameBn,
          teacherNameEn: item.teacher.nameEn,
          designation: item.teacher.designation,
          grossSalary,
          totalDeductions,
          netSalary,
          components,
          unpaidLeaveDays: item.unpaidLeaveDays,
          absentDays: item.absentDays,
          paymentMethod: item.paymentMethod,
          status: item.status,
          adjustmentAmount: Number(item.adjustmentAmount),
          adjustmentReason: item.adjustmentReason,
        };
      });

      const { items: _rawItems, ...runHeader } = run;
      return {
        run: this.serializeRun(runHeader as PayrollRun),
        items: decryptedItems,
      };
    });
  }

  /**
   * Lists monthly payroll runs.
   */
  async listRuns(tenantId: string): Promise<PayrollRun[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const runs = await tx.payrollRun.findMany({
        where: { tenantId },
        orderBy: [{ year: 'desc' }, { month: 'desc' }],
      });
      return runs.map((r) => this.serializeRun(r));
    });
  }
}
