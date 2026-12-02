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
  async applyTemplate(
    tenantId: string,
    institutionType: string,
    actorId: string,
    updateTenantType: boolean = false,
  ) {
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
          if (updateTenantType && tx.tenant?.update) {
            await tx.tenant.update({
              where: { id: tenantId },
              data: {
                institutionType: institutionType.toUpperCase() as any,
                type: institutionType.toUpperCase() as any,
              },
            });
          } else {
            throw new BadRequestException(
              `Tenant institution type is '${tenant.institutionType}', cannot apply incompatible '${institutionType}' template`,
            );
          }
        }
      }

      let createdLevels = 0;
      let createdShifts = 0;
      let createdDepartments = 0;
      let createdGroups = 0;
      let createdSubjects = 0;

      // 1. Levels (idempotent on code)
      const levelRecords: Array<{ id: string; name: string; code: string }> = [];
      for (const lvl of template.levels) {
        let level = await tx.level.findFirst({
          where: { tenantId, code: lvl.code },
        });
        if (!level) {
          level = await tx.level.create({
            data: {
              tenantId,
              name: lvl.name,
              nameBn: lvl.nameBn || null,
              code: lvl.code,
              orderIndex: lvl.orderIndex,
            },
          });
          createdLevels++;
        } else if (level.deletedAt) {
          level = await tx.level.update({
            where: { tenantId_id: { tenantId, id: level.id } },
            data: { deletedAt: null, name: lvl.name, nameBn: lvl.nameBn || null },
          });
          createdLevels++;
        }
        levelRecords.push({ id: level.id, name: level.name, code: level.code });
      }

      // 2. Shifts (idempotent on name)
      const shiftRecords: Array<{ id: string }> = [];
      for (const s of template.shifts) {
        let shift = await tx.shift.findFirst({
          where: { tenantId, name: s.name },
        });
        if (!shift) {
          shift = await tx.shift.create({
            data: {
              tenantId,
              name: s.name,
              startTime: s.startTime,
              endTime: s.endTime,
            },
          });
          createdShifts++;
        } else if (shift.deletedAt) {
          shift = await tx.shift.update({
            where: { tenantId_id: { tenantId, id: shift.id } },
            data: { deletedAt: null, startTime: s.startTime, endTime: s.endTime },
          });
          createdShifts++;
        }
        shiftRecords.push({ id: shift.id });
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
      const subjectRecords: Array<{ id: string; code: string }> = [];
      for (const sub of template.subjects) {
        let subject = await tx.subject.findFirst({
          where: { tenantId, code: sub.code },
        });
        if (!subject) {
          subject = await tx.subject.create({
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
        } else if (subject.deletedAt) {
          subject = await tx.subject.update({
            where: { tenantId_id: { tenantId, id: subject.id } },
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
        subjectRecords.push({ id: subject.id, code: subject.code });
      }

      // 6. Ensure active academic year exists
      let currentYear: { id: string } | null = null;
      if (tx.academicYear?.findFirst) {
        currentYear = await tx.academicYear.findFirst({
          where: { tenantId, deletedAt: null },
        });
        if (!currentYear && tx.academicYear.create) {
          const yearNumber = new Date().getFullYear();
          currentYear = await tx.academicYear.create({
            data: {
              tenantId,
              name: `${yearNumber} শিক্ষাবর্ষ`,
              startDate: new Date(`${yearNumber}-01-01`),
              endDate: new Date(`${yearNumber}-12-31`),
              status: 'ACTIVE',
            },
          });
        }
      }

      // 7. Ensure default section for each level if none exists
      if (currentYear && shiftRecords[0] && tx.section?.findFirst) {
        const defaultBranch = tx.branch?.findFirst
          ? await tx.branch.findFirst({
              where: { tenantId, isDefault: true, deletedAt: null },
            })
          : null;
        for (const lvl of levelRecords) {
          const existingSection = await tx.section.findFirst({
            where: { tenantId, levelId: lvl.id, academicYearId: currentYear.id, deletedAt: null },
          });
          if (!existingSection) {
            await tx.section.create({
              data: {
                tenantId,
                branchId: defaultBranch?.id || null,
                academicYearId: currentYear.id,
                levelId: lvl.id,
                shiftId: shiftRecords[0].id,
                name: 'ক শাখা (Section A)',
                capacity: 40,
              },
            });
          }
        }
      }

      // 8. Assign Level-Subject mappings if levelSubject table exists
      if (tx.levelSubject?.findFirst && levelRecords.length > 0 && subjectRecords.length > 0) {
        for (const lvl of levelRecords) {
          const matchingSubjects = subjectRecords.filter((s) => {
            if (s.code.startsWith(`${lvl.code}-`)) return true;
            if (lvl.code === 'NURSERY' && s.code.startsWith('NUR-')) return true;
            return false;
          });
          const targets = matchingSubjects.length > 0 ? matchingSubjects : subjectRecords;
          for (const s of targets) {
            const exists = await tx.levelSubject.findFirst({
              where: { tenantId, levelId: lvl.id, subjectId: s.id, deletedAt: null },
            });
            if (!exists) {
              await tx.levelSubject.create({
                data: {
                  tenantId,
                  levelId: lvl.id,
                  subjectId: s.id,
                  marksDistribution: {},
                },
              });
            }
          }
        }
      }

      // 9. Audit append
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
