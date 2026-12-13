import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import {
  escapeCsvField,
  sanitizeSpreadsheetCell,
} from '../../reporting/services/report-export.service.js';
import type {
  CreateGovTemplateDto,
  ExportGovReportDto,
  PreviewGovReportDto,
  UpdateGovTemplateDto,
} from '../dto/gov-template.dto.js';
import { GOV_AUTHORITIES } from '../gov-reports.constants.js';

const ALLOWED_SOURCE_FIELDS: Record<PreviewGovReportDto['templateType'], Set<string>> = {
  EMIS_ENROLLMENT: new Set(['classLevel', 'boysCount', 'girlsCount', 'totalCount']),
  TEACHER_MPO_PROFILE: new Set(['nameBn', 'nameEn', 'designation', 'qualification', 'status']),
  RESULTS_SUMMARY: new Set(['examId', 'examName', 'totalCandidates', 'passRate', 'gpa5Count']),
  INSTITUTION_PROFILE: new Set([
    'nameBn',
    'nameEn',
    'slug',
    'eiin',
    'institutionType',
    'totalBranches',
    'totalStudents',
    'totalTeachers',
  ]),
};

const DEFAULT_MAPPINGS_BY_TYPE: Record<
  PreviewGovReportDto['templateType'],
  Record<string, string>
> = {
  EMIS_ENROLLMENT: {
    'Class / Grade': 'classLevel',
    'Boys Enrolled': 'boysCount',
    'Girls Enrolled': 'girlsCount',
    'Total Students': 'totalCount',
  },
  TEACHER_MPO_PROFILE: {
    'Staff Name (BN)': 'nameBn',
    'Staff Name (EN)': 'nameEn',
    Designation: 'designation',
    Qualification: 'qualification',
    Status: 'status',
  },
  RESULTS_SUMMARY: {
    'Exam Code': 'examId',
    'Exam Title': 'examName',
    'Total Candidates': 'totalCandidates',
    'Pass Rate %': 'passRate',
    'GPA 5 Count': 'gpa5Count',
  },
  INSTITUTION_PROFILE: {
    'Institution Name (BN)': 'nameBn',
    'Institution Name (EN)': 'nameEn',
    'EIIN / Slug': 'slug',
    'Institution Type': 'institutionType',
    'Total Branches': 'totalBranches',
    'Total Students': 'totalStudents',
    'Total Teachers': 'totalTeachers',
  },
};

const DEFAULT_AUTHORITY_BY_TYPE: Record<PreviewGovReportDto['templateType'], string> = {
  EMIS_ENROLLMENT: GOV_AUTHORITIES.BANBEIS,
  TEACHER_MPO_PROFILE: GOV_AUTHORITIES.DSHE,
  RESULTS_SUMMARY: 'EDUCATION_BOARD',
  INSTITUTION_PROFILE: 'MINISTRY_OF_EDUCATION',
};

/**
 * ARCHITECTURAL ASSUMPTION:
 * Official government formats (BANBEIS, DSHE, Bangladesh Madrasah Education Board, BTEB)
 * change periodically across circulars and fiscal years. Exact official CSV/Excel layouts
 * must be supplied/uploaded by the developer or institution rather than guessed.
 * The GovReportsService provides a flexible dynamic mapping engine over allowlisted datasets.
 */
@Injectable()
export class GovReportsService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  private validateFieldMappings(
    templateType: PreviewGovReportDto['templateType'],
    mappings: Record<string, string>,
  ): void {
    const allowedFields = ALLOWED_SOURCE_FIELDS[templateType];
    for (const [colName, sourceField] of Object.entries(mappings)) {
      if (!allowedFields.has(sourceField)) {
        throw new BadRequestException(
          `Disallowed source field '${sourceField}' for column '${colName}' in template '${templateType}'`,
        );
      }
    }
  }

  private resolveEffectiveBranchScope(
    principal: AuthenticatedPrincipal,
    requestedBranchId?: string,
  ): string | undefined {
    const isOrgWide =
      principal.isOrgWide ||
      principal.role === 'SUPER_ADMIN' ||
      principal.role === 'ADMIN' ||
      principal.role === 'PRINCIPAL';

    if (requestedBranchId) {
      if (!isOrgWide && !principal.allowedBranchIds?.includes(requestedBranchId)) {
        throw new ForbiddenException(
          'Access denied: You do not have permission to generate reports for this branch',
        );
      }
      return requestedBranchId;
    }

    if (!isOrgWide && principal.activeBranchId) {
      return principal.activeBranchId;
    }
    return undefined;
  }

  async createTemplate(
    tenantId: string,
    dto: CreateGovTemplateDto,
    principal: AuthenticatedPrincipal,
  ) {
    this.validateFieldMappings(dto.templateType, dto.fieldMappings);

    return this.tenantDb.run({ tenantId }, async (tx) => {
      const template = await tx.govReportTemplate.create({
        data: {
          tenantId,
          templateType: dto.templateType,
          name: dto.name,
          targetAuthority: dto.targetAuthority,
          fieldMappings: dto.fieldMappings as Prisma.InputJsonValue,
          headerConfig: (dto.headerConfig as Prisma.InputJsonValue) || {},
          isActive: dto.isActive ?? true,
          updatedById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        action: 'GOV_TEMPLATE_CREATED',
        entityType: 'GOV_REPORT_TEMPLATE',
        entityId: template.id,
        newValues: { name: template.name, authority: template.targetAuthority },
      });

      return template;
    });
  }

  async updateTemplate(
    tenantId: string,
    templateId: string,
    dto: UpdateGovTemplateDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run({ tenantId }, async (tx) => {
      const existing = await tx.govReportTemplate.findFirst({
        where: { tenantId, id: templateId },
      });

      if (!existing) {
        throw new NotFoundException(`Government report template '${templateId}' not found`);
      }

      if (dto.fieldMappings) {
        const nextType = (dto.templateType ??
          existing.templateType) as PreviewGovReportDto['templateType'];
        this.validateFieldMappings(nextType, dto.fieldMappings);
      }

      const updated = await tx.govReportTemplate.update({
        where: { tenantId_id: { tenantId, id: templateId } },
        data: {
          ...(dto.name ? { name: dto.name } : {}),
          ...(dto.targetAuthority ? { targetAuthority: dto.targetAuthority } : {}),
          ...(dto.fieldMappings
            ? { fieldMappings: dto.fieldMappings as Prisma.InputJsonValue }
            : {}),
          ...(dto.headerConfig ? { headerConfig: dto.headerConfig as Prisma.InputJsonValue } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          version: existing.version + 1,
          updatedById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        action: 'GOV_TEMPLATE_UPDATED',
        entityType: 'GOV_REPORT_TEMPLATE',
        entityId: templateId,
        newValues: { newVersion: updated.version },
      });

      return updated;
    });
  }

  async listTemplates(tenantId: string) {
    return this.tenantDb.run({ tenantId }, async (tx) => {
      return tx.govReportTemplate.findMany({
        where: { tenantId },
        orderBy: { updatedAt: 'desc' },
        take: 100,
      });
    });
  }

  private async queryDatasetRows(
    tx: TenantTx,
    tenantId: string,
    templateType: PreviewGovReportDto['templateType'],
    branchFilter?: string,
  ): Promise<Record<string, unknown>[]> {
    switch (templateType) {
      case 'EMIS_ENROLLMENT': {
        const [levels, students] = await Promise.all([
          tx.level.findMany({
            where: { tenantId, deletedAt: null },
            orderBy: { orderIndex: 'asc' },
            take: 100,
          }),
          tx.student.findMany({
            where: {
              tenantId,
              deletedAt: null,
              ...(branchFilter ? { branchId: branchFilter } : {}),
            },
            select: { currentLevelId: true, gender: true },
          }),
        ]);

        const countsByLevel = new Map<string, { boys: number; girls: number; total: number }>();
        for (const st of students) {
          if (!st.currentLevelId) continue;
          const entry = countsByLevel.get(st.currentLevelId) ?? { boys: 0, girls: 0, total: 0 };
          entry.total += 1;
          if (st.gender === 'MALE') entry.boys += 1;
          else if (st.gender === 'FEMALE') entry.girls += 1;
          countsByLevel.set(st.currentLevelId, entry);
        }

        return levels.map((lvl) => {
          const stats = countsByLevel.get(lvl.id) ?? { boys: 0, girls: 0, total: 0 };
          const label =
            lvl.nameBn || lvl.name || (lvl as { nameEn?: string }).nameEn || lvl.code || lvl.id;
          return {
            classLevel: label,
            boysCount: stats.boys,
            girlsCount: stats.girls,
            totalCount: stats.total,
          };
        });
      }

      case 'TEACHER_MPO_PROFILE': {
        const teachers = await tx.teacher.findMany({
          where: {
            tenantId,
            deletedAt: null,
            ...(branchFilter ? { branchId: branchFilter } : {}),
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        });

        return teachers.map((t) => ({
          nameBn: t.nameBn,
          nameEn: t.nameEn,
          designation: t.designation,
          qualification: t.qualification ?? 'N/A',
          status: t.status,
        }));
      }

      case 'RESULTS_SUMMARY': {
        const results = await tx.examResult.findMany({
          where: { tenantId },
          orderBy: { createdAt: 'desc' },
          take: 250,
          include: {
            exam: { select: { id: true, name: true, examType: true } },
          },
        });

        const byExam = new Map<
          string,
          { examId: string; examName: string; total: number; passed: number; gpa5: number }
        >();

        for (const r of results) {
          const examId = r.examId;
          const existing = byExam.get(examId) ?? {
            examId,
            examName: r.exam?.name || examId,
            total: 0,
            passed: 0,
            gpa5: 0,
          };
          existing.total += 1;
          if (r.isPass) existing.passed += 1;
          const gpaNum = Number(r.gpa ?? 0);
          if (r.letterGrade === 'A+' || gpaNum === 5 || gpaNum >= 500) {
            existing.gpa5 += 1;
          }
          byExam.set(examId, existing);
        }

        return Array.from(byExam.values()).map((summary) => ({
          examId: summary.examId,
          examName: summary.examName,
          totalCandidates: summary.total,
          passRate:
            summary.total > 0 ? Number(((summary.passed / summary.total) * 100).toFixed(2)) : 0,
          gpa5Count: summary.gpa5,
        }));
      }

      case 'INSTITUTION_PROFILE': {
        const [tenant, totalBranches, totalStudents, totalTeachers] = await Promise.all([
          tx.tenant.findUnique({
            where: { id: tenantId },
            select: {
              nameBn: true,
              nameEn: true,
              slug: true,
              institutionType: true,
            },
          }),
          tx.branch.count({ where: { tenantId, deletedAt: null } }),
          tx.student.count({
            where: {
              tenantId,
              deletedAt: null,
              ...(branchFilter ? { branchId: branchFilter } : {}),
            },
          }),
          tx.teacher.count({
            where: {
              tenantId,
              deletedAt: null,
              ...(branchFilter ? { branchId: branchFilter } : {}),
            },
          }),
        ]);

        const tenantObj = tenant as {
          nameBn?: string;
          nameEn?: string;
          slug?: string;
          eiin?: string;
          institutionType?: string;
        } | null;

        return [
          {
            nameBn: tenantObj?.nameBn || tenantObj?.nameEn || 'N/A',
            nameEn: tenantObj?.nameEn || 'N/A',
            slug: tenantObj?.slug || tenantObj?.eiin || 'N/A',
            eiin: tenantObj?.slug || tenantObj?.eiin || 'N/A',
            institutionType: tenantObj?.institutionType || 'SCHOOL',
            totalBranches,
            totalStudents,
            totalTeachers,
          },
        ];
      }
    }
  }

  /**
   * Generates mapped preview rows directly from database state without exporting.
   */
  async previewReport(
    tenantId: string,
    dto: PreviewGovReportDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{
    columns: string[];
    sampleRows: Record<string, unknown>[];
    rowCount: number;
    officialLayoutNotice: string;
  }> {
    const branchFilter = this.resolveEffectiveBranchScope(principal, dto.branchId);

    return this.tenantDb.run(
      {
        tenantId,
        userId: principal.userId,
        branchIds: principal.allowedBranchIds,
        activeBranchId: principal.activeBranchId,
        isOrgWide: !branchFilter,
      },
      async (tx) => {
        let mappings: Record<string, string> = dto.fieldMappings || {};

        if (dto.templateId) {
          const tpl = await tx.govReportTemplate.findFirst({
            where: { tenantId, id: dto.templateId },
          });
          if (!tpl) {
            throw new NotFoundException(`Government report template '${dto.templateId}' not found`);
          }
          mappings = (tpl.fieldMappings as Record<string, string>) || mappings;
        }

        if (Object.keys(mappings).length === 0) {
          mappings = DEFAULT_MAPPINGS_BY_TYPE[dto.templateType];
        }

        this.validateFieldMappings(dto.templateType, mappings);

        const rawRows = await this.queryDatasetRows(tx, tenantId, dto.templateType, branchFilter);
        const columns = Object.keys(mappings);

        const sampleRows = rawRows.map((raw) => {
          const mapped: Record<string, unknown> = {};
          for (const [colName, sourceProp] of Object.entries(mappings)) {
            mapped[colName] = raw[sourceProp] ?? 'N/A';
          }
          return mapped;
        });

        return {
          columns,
          sampleRows,
          rowCount: sampleRows.length,
          officialLayoutNotice:
            'Assumption: Baseline layout mapped dynamically. Exact official board format must be verified with board circular sample files.',
        };
      },
    );
  }

  private formatCsvDocument(params: {
    targetAuthority: string;
    reportTitle: string;
    tenantName: string;
    eiin: string;
    columns: string[];
    rows: Record<string, unknown>[];
  }): Buffer {
    const lines: string[] = [];
    lines.push(`# GOVERNMENT OF THE PEOPLE'S REPUBLIC OF BANGLADESH - ${params.targetAuthority}`);
    lines.push(`# Institution: ${params.tenantName} | EIIN: ${params.eiin}`);
    lines.push(`# Report: ${params.reportTitle} | Generated: ${new Date().toISOString()}`);

    const headers = params.columns.map((c) => escapeCsvField(c));
    lines.push(headers.join(','));

    for (const row of params.rows) {
      const rowVals = params.columns.map((col) => {
        const val = sanitizeSpreadsheetCell(row[col]);
        return escapeCsvField(val);
      });
      lines.push(rowVals.join(','));
    }

    return Buffer.from('\uFEFF' + lines.join('\r\n'), 'utf-8');
  }

  /**
   * Generates official government export CSV from either a saved template or dynamic mapping preset.
   */
  async generateAdHocGovExport(
    tenantId: string,
    dto: ExportGovReportDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{ fileName: string; content: Buffer }> {
    if (dto.templateId) {
      return this.generateGovExport(tenantId, dto.templateId, principal, dto.branchId);
    }

    const preview = await this.previewReport(tenantId, dto, principal);
    const authority = DEFAULT_AUTHORITY_BY_TYPE[dto.templateType];

    return this.tenantDb.run({ tenantId }, async (tx) => {
      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
        select: { nameBn: true, nameEn: true, slug: true },
      });
      const tenantObj = tenant as {
        nameBn?: string;
        nameEn?: string;
        slug?: string;
        eiin?: string;
      } | null;

      const tenantName = tenantObj?.nameBn
        ? `${tenantObj.nameBn} (${tenantObj.nameEn || ''})`
        : tenantObj?.nameEn || 'Smart Campus';
      const eiin = tenantObj?.slug || tenantObj?.eiin || 'N/A';

      const content = this.formatCsvDocument({
        targetAuthority: authority,
        reportTitle: dto.templateType,
        tenantName,
        eiin,
        columns: preview.columns,
        rows: preview.sampleRows,
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        action: 'GOV_REPORT_EXPORTED',
        entityType: 'GOV_REPORT_EXPORT',
        entityId: dto.templateType,
        newValues: {
          targetAuthority: authority,
          rowCount: preview.rowCount,
        },
      });

      return {
        fileName: `gov_report_${authority}_${Date.now()}.csv`,
        content,
      };
    });
  }

  /**
   * Generates official government export CSV from a persisted GovReportTemplate.
   */
  async generateGovExport(
    tenantId: string,
    templateId: string,
    principal: AuthenticatedPrincipal,
    branchId?: string,
  ): Promise<{ fileName: string; content: Buffer }> {
    return this.tenantDb.run({ tenantId }, async (tx) => {
      const tpl = await tx.govReportTemplate.findFirst({
        where: { tenantId, id: templateId },
      });

      if (!tpl) {
        throw new NotFoundException(`Government report template '${templateId}' not found`);
      }

      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
        select: { nameBn: true, nameEn: true, slug: true },
      });
      const tenantObj = tenant as {
        nameBn?: string;
        nameEn?: string;
        slug?: string;
        eiin?: string;
      } | null;

      const preview = await this.previewReport(
        tenantId,
        {
          templateId: tpl.id,
          templateType: tpl.templateType as PreviewGovReportDto['templateType'],
          ...(branchId ? { branchId } : {}),
        },
        principal,
      );

      const tenantName = tenantObj?.nameBn
        ? `${tenantObj.nameBn} (${tenantObj.nameEn || ''})`
        : tenantObj?.nameEn || 'Smart Campus';
      const eiin = tenantObj?.slug || tenantObj?.eiin || 'N/A';

      const content = this.formatCsvDocument({
        targetAuthority: tpl.targetAuthority,
        reportTitle: tpl.name,
        tenantName,
        eiin,
        columns: preview.columns,
        rows: preview.sampleRows,
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        action: 'GOV_REPORT_EXPORTED',
        entityType: 'GOV_REPORT_TEMPLATE',
        entityId: templateId,
        newValues: {
          targetAuthority: tpl.targetAuthority,
          rowCount: preview.rowCount,
        },
      });

      return {
        fileName: `gov_report_${tpl.targetAuthority}_${Date.now()}.csv`,
        content,
      };
    });
  }
}
