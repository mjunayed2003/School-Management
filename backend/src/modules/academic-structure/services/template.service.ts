import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import {
  ACADEMIC_AUDIT_ACTIONS,
  INSTITUTION_TEMPLATES,
  type InstitutionTemplateData,
} from '../academic.constants.js';

@Injectable()
export class AcademicTemplateService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  /**
   * Preview a pre-defined institution template without mutating the database.
   */
  previewTemplate(institutionType: string): InstitutionTemplateData {
    const key = institutionType.toUpperCase();
    const template = INSTITUTION_TEMPLATES[key];
    if (!template) {
      throw new BadRequestException(
        `Unknown institution template '${institutionType}'. Supported: ${Object.keys(INSTITUTION_TEMPLATES).join(', ')}`,
      );
    }
    return template;
  }

  /**
   * Idempotently apply an institution template to a tenant.
   * If entities with matching codes/names exist, they are preserved to prevent duplicates.
   */
  async applyTemplate(tenantId: string, institutionType: string, actorId: string) {
    const template = this.previewTemplate(institutionType);

    return this.tenantDb.run(tenantId, async (tx) => {
      // 0. Verify tenant registered institutionType matches template
      if (tx.tenant?.findUnique) {
        const tenant = await tx.tenant.findUnique({
          where: { id: tenantId },
        });
        if (
          tenant &&
          tenant.institutionType &&
          (tenant.institutionType as string) !== 'CUSTOM' &&
          (tenant.institutionType as string) !== institutionType.toUpperCase()
        ) {
          throw new BadRequestException(
            `Tenant institution type is '${tenant.institutionType}', cannot apply incompatible '${institutionType}' template`,
          );
        }
      }

      let createdLevels = 0;
      let createdShifts = 0;
      let createdDepartments = 0;
      let createdGroups = 0;
      let createdSubjects = 0;

      // 1. Levels (idempotent on code)
      for (const lvl of template.levels) {
        const existing = await tx.level.findFirst({
          where: { tenantId, code: lvl.code },
        });
        if (!existing) {
          await tx.level.create({
            data: {
              tenantId,
              name: lvl.name,
              nameBn: lvl.nameBn || null,
              code: lvl.code,
              orderIndex: lvl.orderIndex,
            },
          });
          createdLevels++;
        } else if (existing.deletedAt) {
          await tx.level.update({
            where: { tenantId_id: { tenantId, id: existing.id } },
            data: { deletedAt: null, name: lvl.name, nameBn: lvl.nameBn || null },
          });
          createdLevels++;
        }
      }

      // 2. Shifts (idempotent on name)
      for (const s of template.shifts) {
        const existing = await tx.shift.findFirst({
          where: { tenantId, name: s.name },
        });
        if (!existing) {
          await tx.shift.create({
            data: {
              tenantId,
              name: s.name,
              startTime: s.startTime,
              endTime: s.endTime,
            },
          });
          createdShifts++;
        } else if (existing.deletedAt) {
          await tx.shift.update({
            where: { tenantId_id: { tenantId, id: existing.id } },
            data: { deletedAt: null, startTime: s.startTime, endTime: s.endTime },
          });
          createdShifts++;
        }
      }

      // 3. Departments (idempotent on code)
      for (const d of template.departments) {
        const existing = await tx.department.findFirst({
          where: { tenantId, code: d.code },
        });
        if (!existing) {
          await tx.department.create({
            data: {
              tenantId,
              name: d.name,
              nameBn: d.nameBn || null,
              code: d.code,
            },
          });
          createdDepartments++;
        } else if (existing.deletedAt) {
          await tx.department.update({
            where: { tenantId_id: { tenantId, id: existing.id } },
            data: { deletedAt: null, name: d.name, nameBn: d.nameBn || null },
          });
          createdDepartments++;
        }
      }

      // 4. Subject Groups (idempotent on code)
      for (const g of template.subjectGroups) {
        const existing = await tx.subjectGroup.findFirst({
          where: { tenantId, code: g.code },
        });
        if (!existing) {
          await tx.subjectGroup.create({
            data: {
              tenantId,
              name: g.name,
              nameBn: g.nameBn || null,
              code: g.code,
            },
          });
          createdGroups++;
        } else if (existing.deletedAt) {
          await tx.subjectGroup.update({
            where: { tenantId_id: { tenantId, id: existing.id } },
            data: { deletedAt: null, name: g.name, nameBn: g.nameBn || null },
          });
          createdGroups++;
        }
      }

      // 5. Subjects (idempotent on code)
      for (const sub of template.subjects) {
        const existing = await tx.subject.findFirst({
          where: { tenantId, code: sub.code },
        });
        if (!existing) {
          await tx.subject.create({
            data: {
              tenantId,
              name: sub.name,
              nameBn: sub.nameBn || null,
              nameEn: sub.nameEn || null,
              nameAr: sub.nameAr || null,
              code: sub.code,
              type: sub.type,
              creditHours: sub.creditHours ? Number(sub.creditHours) : null,
              passRule: sub.passRule || null,
              isOptional: Boolean(sub.isOptional),
            },
          });
          createdSubjects++;
        } else if (existing.deletedAt) {
          await tx.subject.update({
            where: { tenantId_id: { tenantId, id: existing.id } },
            data: {
              deletedAt: null,
              name: sub.name,
              nameBn: sub.nameBn || null,
              nameEn: sub.nameEn || null,
              nameAr: sub.nameAr || null,
              type: sub.type,
            },
          });
          createdSubjects++;
        }
      }

      // 6. Audit append
      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: ACADEMIC_AUDIT_ACTIONS.TEMPLATE_APPLIED,
        entityType: 'InstitutionTemplate',
        entityId: template.institutionType,
        newValues: {
          institutionType: template.institutionType,
          createdLevels,
          createdShifts,
          createdDepartments,
          createdGroups,
          createdSubjects,
        },
      });

      return {
        success: true,
        institutionType: template.institutionType,
        createdLevels,
        createdShifts,
        createdDepartments,
        createdGroups,
        createdSubjects,
      };
    });
  }
}
