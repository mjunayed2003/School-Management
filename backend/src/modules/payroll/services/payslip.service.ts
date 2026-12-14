import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { CipherService } from '../../../core/security/cipher.service.js';
import { getPlatformPublicOrigin } from '../../../core/tenancy/tenant-resolver.service.js';
import { PayslipPdfService } from './payslip-pdf.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { DecryptedPayrollItemView, DecryptedSalaryComponents } from '../payroll.types.js';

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
export class PayslipService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(CipherService)
    private readonly cipherService: CipherService,
    @Inject(PayslipPdfService)
    private readonly pdfService: PayslipPdfService,
  ) {}

  /**
   * Retrieves and decrypts a specific payslip item.
   * STRICT ACCESS CONTROL: Employees can ONLY view their own payslip.
   * RESTRICTED DATA: Every access is logged to salary_view_logs.
   */
  async getPayslip(
    tenantId: string,
    itemId: string,
    principal: AuthenticatedPrincipal,
    reqMeta?: { ip?: string | undefined; userAgent?: string | undefined },
  ): Promise<DecryptedPayrollItemView> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const item = await tx.payrollRunItem.findFirst({
        where: { tenantId, id: itemId },
        include: { teacher: true, payrollRun: true },
      });

      if (!item) {
        throw new NotFoundException(`Payslip item ${itemId} not found`);
      }

      // Check ownership
      const isPrivileged = FINANCE_ROLES.has(principal.role);
      const isOwner = item.teacher.userId === principal.userId;

      if (!isPrivileged && !isOwner) {
        throw new ForbiddenException('Access denied: You may only view your own payslip');
      }

      // Log access to restricted table
      await tx.salaryViewLog.create({
        data: {
          tenantId,
          viewerUserId: principal.userId,
          targetTeacherId: item.teacherId,
          payrollRunId: item.payrollRunId,
          action: 'VIEW_PAYSLIP',
          ipAddress: reqMeta?.ip ?? null,
          userAgent: reqMeta?.userAgent ?? null,
        },
      });

      const grossSalary = parseInt(this.cipherService.decrypt(item.grossSalaryCipher), 10);
      const totalDeductions = parseInt(this.cipherService.decrypt(item.totalDeductionsCipher), 10);
      const netSalary = parseInt(this.cipherService.decrypt(item.netSalaryCipher), 10);
      const components: DecryptedSalaryComponents = JSON.parse(
        this.cipherService.decrypt(item.componentsCipher),
      );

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
  }

  /**
   * Generates a downloadable Bangla Payslip PDF.
   */
  async generatePayslipPdf(
    tenantId: string,
    itemId: string,
    principal: AuthenticatedPrincipal,
    reqMeta?: { ip?: string | undefined; userAgent?: string | undefined },
  ): Promise<Buffer> {
    const item = await this.getPayslip(tenantId, itemId, principal, reqMeta);

    return this.tenantDb.run(tenantId, async (tx) => {
      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
      });

      const run = await tx.payrollRun.findFirst({
        where: { tenantId, id: item.payrollRunId },
      });

      // Log PDF download event
      await tx.salaryViewLog.create({
        data: {
          tenantId,
          viewerUserId: principal.userId,
          targetTeacherId: item.teacherId,
          payrollRunId: item.payrollRunId,
          action: 'DOWNLOAD_PAYSLIP_PDF',
          ipAddress: reqMeta?.ip ?? null,
          userAgent: reqMeta?.userAgent ?? null,
        },
      });

      return this.pdfService.generatePayslip(item, {
        tenantNameBn: tenant?.name ?? 'Smart Campus Institution',
        tenantNameEn: tenant?.name ?? 'Smart Campus Institution',
        monthTitle: run?.title ?? 'Payroll Month',
        verificationUrl: `${getPlatformPublicOrigin()}/verify/payslip/${item.id}`,
      });
    });
  }
}
