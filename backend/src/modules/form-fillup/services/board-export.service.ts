import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import crypto from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import type { ExportBoardSubmissionDto } from '../dto/board-export.dto.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

/**
 * Escapes a cell value to prevent CSV/Formula injection attacks.
 * If a cell begins with '=', '+', '-', '@', '\t', '\r', prefix it with a single quote `'`.
 */
export function sanitizeForFormulaInjection(val: unknown): string {
  if (val === null || val === undefined) return '';
  const raw = String(val);
  const dangerousPrefixes = ['=', '+', '-', '@', '\t', '\r', '\n', '|'];
  for (const prefix of dangerousPrefixes) {
    if (raw.startsWith(prefix)) {
      return `'${raw}`;
    }
  }
  const trimmed = raw.trim();
  for (const prefix of dangerousPrefixes) {
    if (trimmed.startsWith(prefix)) {
      return `'${raw}`;
    }
  }
  return trimmed;
}

@Injectable()
export class BoardExportService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async exportBoardSubmission(
    tenantId: string,
    dto: ExportBoardSubmissionDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{
    filename: string;
    fileContent: Buffer;
    contentType: string;
    studentCount: number;
    fileHash: string;
    watermark: string;
  }> {
    const role = (principal.role ?? '').toUpperCase();
    const allowed = new Set([
      'SUPER_ADMIN',
      'OWNER',
      'PRINCIPAL',
      'ADMIN',
      'HEADMASTER',
      'EXAM_CONTROLLER',
    ]);
    if (!allowed.has(role)) {
      throw new ForbiddenException('You do not have permission to export board submission data');
    }

    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const window = await tx.formFillupWindow.findFirst({
        where: { tenantId, id: dto.windowId },
      });
      if (!window) {
        throw new NotFoundException(`Form fill-up window '${dto.windowId}' not found`);
      }

      // Fetch approved/paid form fill-ups for this window
      const forms = await tx.examFormFillup.findMany({
        where: {
          tenantId,
          windowId: dto.windowId,
          status: { in: ['APPROVED', 'PAID', 'ADMIT_ISSUED'] },
        },
        include: {
          combination: true,
          subjectChoice: true,
          admitCard: true,
        },
        orderBy: { createdAt: 'asc' },
      });

      // Build CSV rows
      const headers = [
        'SL',
        'Student ID',
        'Exam Type',
        'Session',
        'Roll Number',
        'Registration Number',
        'Subject Combination',
        'Elective Subjects',
        '4th Subject',
        'Attendance %',
        'Dues Cleared',
        'Payment Status',
        'Admit Card Number',
        'Status',
      ];

      const rows: string[][] = [headers];

      for (let i = 0; i < forms.length; i++) {
        const f = forms[i]!;
        // Fetch student board registration if available
        const reg = await tx.boardRegistration.findFirst({
          where: { tenantId, studentId: f.studentId, examType: window.examType },
        });

        const selectedElectives = (f.subjectChoice?.selectedElectives as string[]) || [];
        const electivesStr = selectedElectives.join('; ');

        const row = [
          String(i + 1),
          sanitizeForFormulaInjection(f.studentId),
          sanitizeForFormulaInjection(window.examType),
          sanitizeForFormulaInjection(reg?.session ?? 'CURRENT'),
          sanitizeForFormulaInjection(reg?.rollNumber ?? ''),
          sanitizeForFormulaInjection(reg ? 'ENCRYPTED_ID' : ''),
          sanitizeForFormulaInjection(f.combination?.code ?? 'N/A'),
          sanitizeForFormulaInjection(electivesStr),
          sanitizeForFormulaInjection(f.subjectChoice?.fourthSubject ?? ''),
          sanitizeForFormulaInjection(
            f.attendancePercentage ? `${f.attendancePercentage}%` : 'N/A',
          ),
          sanitizeForFormulaInjection(f.duesCleared ? 'YES' : 'NO'),
          sanitizeForFormulaInjection(f.paymentStatus),
          sanitizeForFormulaInjection(f.admitCard?.admitCardNumber ?? ''),
          sanitizeForFormulaInjection(f.status),
        ];

        rows.push(row);
      }

      // Format as CSV
      const csvString = rows
        .map((r) =>
          r
            .map((cell) => {
              // Quote cell if it contains comma, double quote or newline
              if (/[",\n\r]/.test(cell)) {
                return `"${cell.replace(/"/g, '""')}"`;
              }
              return cell;
            })
            .join(','),
        )
        .join('\r\n');

      const fileBuffer = Buffer.from(csvString, 'utf-8');
      const fileHash = crypto.createHash('sha256').update(fileBuffer).digest('hex');
      const now = new Date();
      const watermark = `SmartCampus-T:${tenantId}-U:${principal.userId}-TS:${now.toISOString()}`;

      // Audit log the export
      await tx.formFillupExportLog.create({
        data: {
          tenantId,
          exportedById: principal.userId,
          windowId: dto.windowId,
          exportFormat: dto.format ?? 'CSV',
          filterCriteria: {
            status: dto.status ?? 'APPROVED,PAID,ADMIT_ISSUED',
          } as Prisma.InputJsonValue,
          studentCount: forms.length,
          fileHash,
          watermark,
        },
      });

      const filename = `Board_Submission_${window.examType}_${window.id.substring(0, 8)}.csv`;

      return {
        filename,
        fileContent: fileBuffer,
        contentType: 'text/csv; charset=utf-8',
        studentCount: forms.length,
        fileHash,
        watermark,
      };
    });
  }
}
