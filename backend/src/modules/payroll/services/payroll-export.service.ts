import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { CipherService } from '../../../core/security/cipher.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { PayrollExportFormat } from '../dto/payroll-run.dto.js';

export interface ExportResult {
  filename: string;
  contentType: string;
  content: string;
  totalRecords: number;
  totalAmountMinorUnits: bigint;
}

@Injectable()
export class PayrollExportService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(CipherService)
    private readonly cipherService: CipherService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Neutralizes formula injection attack vectors in CSV/Excel export cells.
   * Prefixes dangerous characters (=, +, -, @, tabs, carriage returns) with a single quote.
   */
  sanitizeCell(val: string | null | undefined): string {
    if (val === null || val === undefined) return '';
    const raw = String(val);
    if (/^[=+\-@\t\r]/.test(raw)) {
      return `'${raw}`;
    }
    const str = raw.trim();
    if (/^[=+\-@\t\r]/.test(str)) {
      return `'${str}`;
    }
    // Escape double quotes in CSV
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  /**
   * Generates payout files for banks or mobile financial services (MFS).
   */
  async exportPayroll(
    tenantId: string,
    runId: string,
    format: PayrollExportFormat,
    principal: AuthenticatedPrincipal,
    reqMeta?: { ip?: string | undefined; userAgent?: string | undefined },
  ): Promise<ExportResult> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const run = await tx.payrollRun.findFirst({
        where: { tenantId, id: runId },
        include: {
          items: {
            include: {
              teacher: {
                include: {
                  salaryAssignments: {
                    where: { isActive: true },
                    take: 1,
                  },
                },
              },
            },
          },
        },
      });

      if (!run) {
        throw new NotFoundException(`Payroll run ${runId} not found`);
      }

      if (run.items.length === 0) {
        throw new BadRequestException('No items available in this payroll run to export');
      }

      let csvHeader = '';
      const lines: string[] = [];
      let totalAmount = 0n;

      if (format === 'BEFTN' || format === 'NPSB') {
        csvHeader =
          'Beneficiary Name,Account Number,Bank Name,Routing Number,Amount BDT,Payment Reference';
        for (const item of run.items) {
          const netSalary = parseInt(this.cipherService.decrypt(item.netSalaryCipher), 10);
          totalAmount += BigInt(netSalary);

          const assignment = item.teacher.salaryAssignments[0];
          const accNo = assignment?.bankAccountNumberCipher
            ? this.cipherService.decrypt(assignment.bankAccountNumberCipher)
            : '';

          const amountBdt = (netSalary / 100).toFixed(2);
          const name = item.teacher.nameEn || item.teacher.nameBn;
          const bankName = assignment?.bankName || '';
          const routing = assignment?.routingNumber || '';
          const ref = `SALARY-${run.year}-${run.month}-${item.teacher.id.slice(0, 6)}`;

          lines.push(
            [
              this.sanitizeCell(name),
              this.sanitizeCell(accNo),
              this.sanitizeCell(bankName),
              this.sanitizeCell(routing),
              amountBdt,
              this.sanitizeCell(ref),
            ].join(','),
          );
        }
      } else {
        // MFS (bKash / Nagad / Rocket)
        csvHeader = 'Mobile Number,Amount BDT,Reference';
        for (const item of run.items) {
          const netSalary = parseInt(this.cipherService.decrypt(item.netSalaryCipher), 10);
          totalAmount += BigInt(netSalary);

          const assignment = item.teacher.salaryAssignments[0];
          const walletNo = assignment?.mobileWalletNumberCipher
            ? this.cipherService.decrypt(assignment.mobileWalletNumberCipher)
            : '';

          const amountBdt = (netSalary / 100).toFixed(2);
          const ref = `SAL-${run.year}${run.month}`;

          lines.push([this.sanitizeCell(walletNo), amountBdt, this.sanitizeCell(ref)].join(','));
        }
      }

      const content = `${csvHeader}\n${lines.join('\n')}\n`;
      const filename = `payroll_${format.toLowerCase()}_${run.year}_${run.month}.csv`;

      // Log access to restricted table
      await tx.salaryViewLog.create({
        data: {
          tenantId,
          viewerUserId: principal.userId,
          payrollRunId: run.id,
          action: `EXPORT_${format}`,
          ipAddress: reqMeta?.ip ?? null,
          userAgent: reqMeta?.userAgent ?? null,
        },
      });

      // Audit log with watermark
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'PAYROLL_EXPORTED',
        entityType: 'PAYROLL_RUN',
        entityId: run.id,
        newValues: {
          format,
          recordCount: run.items.length,
          totalAmountMinorUnits: totalAmount.toString(),
          filename,
        },
      });

      return {
        filename,
        contentType: 'text/csv; charset=utf-8',
        content,
        totalRecords: run.items.length,
        totalAmountMinorUnits: totalAmount,
      };
    });
  }
}
