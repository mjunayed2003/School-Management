import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { CipherService } from '../../../core/security/cipher.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { AssignSalaryDto } from '../dto/salary-assignment.dto.js';
import type { EmployeeSalaryAssignment } from '@prisma/client';

export interface DecryptedSalaryAssignment {
  id: string;
  teacherId: string;
  teacherNameBn: string;
  teacherNameEn: string;
  designation: string;
  salaryStructureId?: string | null;
  effectiveFrom: string;
  effectiveTo?: string | null;
  baseSalaryMinorUnits: number;
  allowances: Array<{ name: string; amountMinorUnits: number }>;
  deductions: Array<{ name: string; amountMinorUnits: number }>;
  paymentMethod: string;
  bankAccountName?: string | null;
  bankAccountNumber?: string | null;
  bankName?: string | null;
  routingNumber?: string | null;
  mobileWalletNumber?: string | null;
  isActive: boolean;
}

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
export class EmployeeSalaryService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(CipherService)
    private readonly cipherService: CipherService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Assigns or updates salary structure and figures for an employee.
   * All sensitive salary fields are encrypted with AES-256-GCM.
   */
  async assignSalary(
    tenantId: string,
    dto: AssignSalaryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<EmployeeSalaryAssignment> {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify teacher exists
      const teacher = await tx.teacher.findFirst({
        where: { tenantId, id: dto.teacherId },
      });

      if (!teacher) {
        throw new NotFoundException(`Teacher ${dto.teacherId} not found`);
      }

      // 2. Encrypt sensitive salary figures
      const baseSalaryCipher = this.cipherService.encrypt(dto.baseSalaryMinorUnits.toString());
      const allowancesCipher = this.cipherService.encrypt(JSON.stringify(dto.allowances ?? []));
      const deductionsCipher = this.cipherService.encrypt(JSON.stringify(dto.deductions ?? []));

      const bankAccountNumberCipher = dto.bankAccountNumber
        ? this.cipherService.encrypt(dto.bankAccountNumber)
        : null;

      const mobileWalletNumberCipher = dto.mobileWalletNumber
        ? this.cipherService.encrypt(dto.mobileWalletNumber)
        : null;

      // 3. Close out previous active assignment if exists
      const effectiveFromDate = new Date(dto.effectiveFrom);
      await tx.employeeSalaryAssignment.updateMany({
        where: { tenantId, teacherId: dto.teacherId, isActive: true },
        data: {
          isActive: false,
          effectiveTo: effectiveFromDate,
        },
      });

      // 4. Create new salary assignment
      const created = await tx.employeeSalaryAssignment.create({
        data: {
          tenantId,
          teacherId: dto.teacherId,
          salaryStructureId: dto.salaryStructureId ?? null,
          effectiveFrom: effectiveFromDate,
          effectiveTo: null,
          baseSalaryCipher,
          allowancesCipher,
          deductionsCipher,
          paymentMethod: dto.paymentMethod,
          bankAccountName: dto.bankAccountName ?? null,
          bankAccountNumberCipher,
          bankName: dto.bankName ?? null,
          routingNumber: dto.routingNumber ?? null,
          mobileWalletNumberCipher,
          isActive: true,
        },
      });

      // 5. Audit log
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'SALARY_ASSIGNED',
        entityType: 'EMPLOYEE_SALARY_ASSIGNMENT',
        entityId: created.id,
        newValues: {
          teacherId: dto.teacherId,
          paymentMethod: dto.paymentMethod,
          effectiveFrom: dto.effectiveFrom,
        },
      });

      return created;
    });
  }

  /**
   * Retrieves decrypted employee salary assignment.
   * RESTRICTED DATA: Logs every view to salary_view_logs.
   * Non-finance roles can ONLY view their own salary assignment.
   */
  async getEmployeeSalary(
    tenantId: string,
    teacherId: string,
    principal: AuthenticatedPrincipal,
    reqMeta?: { ip?: string | undefined; userAgent?: string | undefined },
  ): Promise<DecryptedSalaryAssignment> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const teacher = await tx.teacher.findFirst({
        where: { tenantId, id: teacherId },
      });

      if (!teacher) {
        throw new NotFoundException(`Teacher ${teacherId} not found`);
      }

      // Check access permission: finance staff or the employee themselves
      const isPrivileged = FINANCE_ROLES.has(principal.role);
      const isSelf = teacher.userId === principal.userId;

      if (!isPrivileged && !isSelf) {
        throw new ForbiddenException(
          'Access denied: You are not authorized to view this employee salary information',
        );
      }

      // Log access to restricted salary view log table
      await tx.salaryViewLog.create({
        data: {
          tenantId,
          viewerUserId: principal.userId,
          targetTeacherId: teacherId,
          action: 'VIEW_SALARY_ASSIGNMENT',
          ipAddress: reqMeta?.ip ?? null,
          userAgent: reqMeta?.userAgent ?? null,
        },
      });

      const assignment = await tx.employeeSalaryAssignment.findFirst({
        where: { tenantId, teacherId, isActive: true },
        orderBy: { effectiveFrom: 'desc' },
      });

      if (!assignment) {
        throw new NotFoundException(`No active salary assignment found for teacher ${teacherId}`);
      }

      // Decrypt salary figures
      const baseSalaryMinorUnits = parseInt(
        this.cipherService.decrypt(assignment.baseSalaryCipher),
        10,
      );
      const allowances = JSON.parse(this.cipherService.decrypt(assignment.allowancesCipher));
      const deductions = JSON.parse(this.cipherService.decrypt(assignment.deductionsCipher));

      const bankAccountNumber = assignment.bankAccountNumberCipher
        ? this.cipherService.decrypt(assignment.bankAccountNumberCipher)
        : null;

      const mobileWalletNumber = assignment.mobileWalletNumberCipher
        ? this.cipherService.decrypt(assignment.mobileWalletNumberCipher)
        : null;

      return {
        id: assignment.id,
        teacherId: assignment.teacherId,
        teacherNameBn: teacher.nameBn,
        teacherNameEn: teacher.nameEn,
        designation: teacher.designation,
        salaryStructureId: assignment.salaryStructureId,
        effectiveFrom: assignment.effectiveFrom.toISOString().split('T')[0]!,
        effectiveTo: assignment.effectiveTo?.toISOString().split('T')[0] ?? null,
        baseSalaryMinorUnits,
        allowances,
        deductions,
        paymentMethod: assignment.paymentMethod,
        bankAccountName: assignment.bankAccountName,
        bankAccountNumber,
        bankName: assignment.bankName,
        routingNumber: assignment.routingNumber,
        mobileWalletNumber,
        isActive: assignment.isActive,
      };
    });
  }

  /**
   * Lists all current salary assignments for finance staff.
   */
  async listEmployeeSalaries(
    tenantId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<
    Array<
      Omit<
        EmployeeSalaryAssignment,
        | 'baseSalaryCipher'
        | 'allowancesCipher'
        | 'deductionsCipher'
        | 'bankAccountNumberCipher'
        | 'mobileWalletNumberCipher'
      >
    >
  > {
    if (!FINANCE_ROLES.has(principal.role)) {
      throw new ForbiddenException(
        'Access denied: Insufficient privileges to list salary assignments',
      );
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const assignments = await tx.employeeSalaryAssignment.findMany({
        where: { tenantId, isActive: true },
        include: {
          teacher: true,
          salaryStructure: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      return assignments.map((a) => {
        const {
          baseSalaryCipher,
          allowancesCipher,
          deductionsCipher,
          bankAccountNumberCipher: _ac,
          mobileWalletNumberCipher: _w,
          teacher,
          salaryStructure,
          ...safe
        } = a;

        let baseSalaryMinorUnits = 0;
        let allowances: Array<{ name: string; amountMinorUnits: number }> = [];
        let deductions: Array<{ name: string; amountMinorUnits: number }> = [];
        try {
          if (baseSalaryCipher) {
            baseSalaryMinorUnits = parseInt(this.cipherService.decrypt(baseSalaryCipher), 10) || 0;
          }
          if (allowancesCipher) {
            allowances = JSON.parse(this.cipherService.decrypt(allowancesCipher));
          }
          if (deductionsCipher) {
            deductions = JSON.parse(this.cipherService.decrypt(deductionsCipher));
          }
        } catch {
          // Leave default zeroes if cipher payload is unreadable
        }

        return {
          ...safe,
          ...(teacher
            ? {
                teacherNameEn: teacher.nameEn,
                teacherNameBn: teacher.nameBn,
                designation: teacher.designation,
              }
            : {}),
          ...(salaryStructure ? { salaryStructureName: salaryStructure.name } : {}),
          baseSalaryMinorUnits,
          allowances,
          deductions,
        };
      });
    });
  }
}
