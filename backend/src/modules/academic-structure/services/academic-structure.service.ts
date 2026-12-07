import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { ACADEMIC_AUDIT_ACTIONS } from '../academic.constants.js';
import type {
  AssignSectionTeacherDto,
  CreateAcademicYearDto,
  CreateDepartmentDto,
  CreateLevelDto,
  CreateLevelSubjectDto,
  CreateSectionDto,
  CreateShiftDto,
  CreateSubjectDto,
  CreateSubjectGroupDto,
  CreateTermDto,
  UpdateAcademicYearDto,
  UpdateLevelDto,
  UpdateSectionDto,
  UpdateSubjectDto,
} from '../dto/academic.dto.js';

@Injectable()
export class AcademicStructureService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  // ============================================================================
  // 1. ACADEMIC YEARS
  // ============================================================================

  async createAcademicYear(tenantId: string, dto: CreateAcademicYearDto, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Check duplicate name
      const existingName = await tx.academicYear.findFirst({
        where: { tenantId, name: dto.name, deletedAt: null },
      });
      if (existingName) {
        throw new ConflictException(`Academic year with name '${dto.name}' already exists`);
      }

      // 2. If status is ACTIVE, verify no other active academic year exists
      if (dto.status === 'ACTIVE') {
        const activeYear = await tx.academicYear.findFirst({
          where: { tenantId, status: 'ACTIVE', deletedAt: null },
        });
        if (activeYear) {
          throw new ConflictException(
            `Another academic year ('${activeYear.name}') is already active. Only one active academic year permitted per tenant.`,
          );
        }
      }

      const year = await tx.academicYear.create({
        data: {
          tenantId,
          name: dto.name,
          startDate: new Date(dto.startDate),
          endDate: new Date(dto.endDate),
          status: dto.status,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: ACADEMIC_AUDIT_ACTIONS.YEAR_CREATED,
        entityType: 'AcademicYear',
        entityId: year.id,
        newValues: { name: year.name, status: year.status },
      });

      return year;
    });
  }

  async updateAcademicYear(
    tenantId: string,
    id: string,
    dto: UpdateAcademicYearDto,
    actorId: string,
    canManage = true,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const year = await tx.academicYear.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!year) {
        throw new NotFoundException(`Academic year with ID '${id}' not found`);
      }

      // Closed Year Mutation Lock: Changes to a closed year need explicit academic.manage
      if (year.status === 'CLOSED') {
        if (!canManage) {
          throw new ForbiddenException(
            'Forbidden: Modifying a closed academic year requires explicit academic.manage permission',
          );
        }
        await this.auditService.record(tx, {
          tenantId,
          userId: actorId,
          action: ACADEMIC_AUDIT_ACTIONS.CLOSED_YEAR_MODIFIED,
          entityType: 'AcademicYear',
          entityId: year.id,
          metadata: {
            reason: dto.reason || 'Closed year modification by authorized administrator',
          },
          oldValues: { name: year.name, status: year.status },
          newValues: { ...dto },
        });
      }

      // If updating to ACTIVE, ensure no other year is active
      if (dto.status === 'ACTIVE' && year.status !== 'ACTIVE') {
        const activeYear = await tx.academicYear.findFirst({
          where: { tenantId, status: 'ACTIVE', deletedAt: null, NOT: { id } },
        });
        if (activeYear) {
          throw new ConflictException(
            `Another academic year ('${activeYear.name}') is already active. Only one active academic year permitted per tenant.`,
          );
        }
      }

      const updated = await tx.academicYear.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          name: dto.name ?? year.name,
          startDate: dto.startDate ? new Date(dto.startDate) : year.startDate,
          endDate: dto.endDate ? new Date(dto.endDate) : year.endDate,
          status: dto.status ?? year.status,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action:
          dto.status === 'CLOSED'
            ? ACADEMIC_AUDIT_ACTIONS.YEAR_CLOSED
            : dto.status === 'ACTIVE'
              ? ACADEMIC_AUDIT_ACTIONS.YEAR_ACTIVATED
              : ACADEMIC_AUDIT_ACTIONS.YEAR_UPDATED,
        entityType: 'AcademicYear',
        entityId: updated.id,
        oldValues: { name: year.name, status: year.status },
        newValues: { name: updated.name, status: updated.status },
      });

      return updated;
    });
  }

  async getActiveAcademicYear(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.academicYear.findFirst({
        where: { tenantId, status: 'ACTIVE', deletedAt: null },
      });
    });
  }

  async listAcademicYears(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.academicYear.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: { startDate: 'desc' },
      });
    });
  }

  async getAcademicYearById(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const year = await tx.academicYear.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!year) {
        throw new NotFoundException(`Academic year '${id}' not found`);
      }
      return year;
    });
  }

  // ============================================================================
  // 2. TERMS
  // ============================================================================

  async createTerm(tenantId: string, dto: CreateTermDto, actorId: string, canManage = true) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const year = await tx.academicYear.findFirst({
        where: { tenantId, id: dto.academicYearId, deletedAt: null },
      });
      if (!year) {
        throw new NotFoundException(`Academic year '${dto.academicYearId}' not found`);
      }
      if (year.status === 'CLOSED' && !canManage) {
        throw new ForbiddenException('Forbidden: Cannot add terms to a closed academic year');
      }

      const existing = await tx.term.findFirst({
        where: {
          tenantId,
          academicYearId: dto.academicYearId,
          name: dto.name,
          deletedAt: null,
        },
      });
      if (existing) {
        throw new ConflictException(
          `Term '${dto.name}' already exists for academic year '${year.name}'`,
        );
      }

      return tx.term.create({
        data: {
          tenantId,
          academicYearId: dto.academicYearId,
          name: dto.name,
          startDate: new Date(dto.startDate),
          endDate: new Date(dto.endDate),
        },
      });
    });
  }

  async listTerms(tenantId: string, academicYearId?: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.term.findMany({
        where: {
          tenantId,
          deletedAt: null,
          ...(academicYearId ? { academicYearId } : {}),
        },
        orderBy: { startDate: 'asc' },
      });
    });
  }

  // ============================================================================
  // 3. LEVELS
  // ============================================================================

  async createLevel(tenantId: string, dto: CreateLevelDto, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.level.findFirst({
        where: { tenantId, code: dto.code },
      });
      if (existing && !existing.deletedAt) {
        throw new ConflictException(`Level with code '${dto.code}' already exists`);
      }

      let level;
      if (existing && existing.deletedAt) {
        level = await tx.level.update({
          where: { tenantId_id: { tenantId, id: existing.id } },
          data: {
            name: dto.name,
            nameBn: dto.nameBn || null,
            orderIndex: dto.orderIndex,
            deletedAt: null,
          },
        });
      } else {
        level = await tx.level.create({
          data: {
            tenantId,
            name: dto.name,
            nameBn: dto.nameBn || null,
            code: dto.code,
            orderIndex: dto.orderIndex,
          },
        });
      }

      // Ensure default section in active year if year and shift exist
      if (tx.academicYear?.findFirst && tx.section?.findFirst) {
        const activeYear = await tx.academicYear.findFirst({
          where: { tenantId, status: 'ACTIVE', deletedAt: null },
        });
        const shift = await tx.shift.findFirst({
          where: { tenantId, deletedAt: null },
        });
        const branch = tx.branch?.findFirst
          ? await tx.branch.findFirst({
              where: { tenantId, isDefault: true, deletedAt: null },
            })
          : null;
        if (activeYear && shift) {
          const sec = await tx.section.findFirst({
            where: { tenantId, levelId: level.id, academicYearId: activeYear.id, deletedAt: null },
          });
          if (!sec) {
            await tx.section.create({
              data: {
                tenantId,
                branchId: branch?.id || null,
                academicYearId: activeYear.id,
                levelId: level.id,
                shiftId: shift.id,
                name: 'ক শাখা (Section A)',
                capacity: 40,
              },
            });
          }
        }
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: ACADEMIC_AUDIT_ACTIONS.LEVEL_CREATED,
        entityType: 'Level',
        entityId: level.id,
        newValues: { name: level.name, code: level.code },
      });

      return level;
    });
  }

  async updateLevel(tenantId: string, id: string, dto: UpdateLevelDto, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const level = await tx.level.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!level) {
        throw new NotFoundException(`Level '${id}' not found`);
      }

      if (dto.code && dto.code !== level.code) {
        const duplicate = await tx.level.findFirst({
          where: { tenantId, code: dto.code, deletedAt: null, NOT: { id } },
        });
        if (duplicate) {
          throw new ConflictException(`Level with code '${dto.code}' already exists`);
        }
      }

      const updated = await tx.level.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          name: dto.name ?? level.name,
          nameBn: dto.nameBn !== undefined ? dto.nameBn : level.nameBn,
          code: dto.code ?? level.code,
          orderIndex: dto.orderIndex ?? level.orderIndex,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: ACADEMIC_AUDIT_ACTIONS.LEVEL_UPDATED,
        entityType: 'Level',
        entityId: level.id,
        oldValues: { name: level.name, code: level.code },
        newValues: { name: updated.name, code: updated.code },
      });

      return updated;
    });
  }

  async deleteLevel(tenantId: string, id: string, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const level = await tx.level.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!level) {
        throw new NotFoundException(`Level '${id}' not found`);
      }

      // Check referential integrity: sections or level_subjects
      const hasSections = await tx.section.findFirst({
        where: { tenantId, levelId: id, deletedAt: null },
      });
      if (hasSections) {
        throw new ConflictException('Cannot delete level: Active sections exist under this level');
      }

      const hasLevelSubjects = await tx.levelSubject.findFirst({
        where: { tenantId, levelId: id, deletedAt: null },
      });
      if (hasLevelSubjects) {
        throw new ConflictException(
          'Cannot delete level: Subject curriculum mappings exist for this level',
        );
      }

      // Soft delete
      await tx.level.update({
        where: { tenantId_id: { tenantId, id } },
        data: { deletedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: ACADEMIC_AUDIT_ACTIONS.LEVEL_DELETED,
        entityType: 'Level',
        entityId: level.id,
      });

      return { success: true };
    });
  }

  private async resolveTeacherScopedSectionIds(
    tx: Prisma.TransactionClient,
    tenantId: string,
    principal?: AuthenticatedPrincipal,
  ): Promise<string[] | null> {
    if (!principal) return null;
    const role = (principal.role ?? '').toUpperCase();
    if (role !== 'TEACHER' && role !== 'CLASS_TEACHER') {
      return null;
    }

    const teacher = await tx.teacher.findFirst({
      where: { tenantId, userId: principal.userId, deletedAt: null },
      select: { id: true },
    });
    if (!teacher) return [];

    const [subjectAssignments, guidedSections] = await Promise.all([
      tx.sectionSubjectTeacher.findMany({
        where: { tenantId, teacherId: teacher.id, deletedAt: null },
        select: { sectionId: true },
      }),
      tx.section.findMany({
        where: { tenantId, classTeacherId: teacher.id, deletedAt: null },
        select: { id: true },
      }),
    ]);

    const sectionSet = new Set<string>();
    subjectAssignments.forEach((a: { sectionId: string }) => sectionSet.add(a.sectionId));
    guidedSections.forEach((s: { id: string }) => sectionSet.add(s.id));
    return Array.from(sectionSet);
  }

  async listLevels(tenantId: string, principal?: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const assignedSectionIds = await this.resolveTeacherScopedSectionIds(tx, tenantId, principal);
      if (assignedSectionIds !== null && assignedSectionIds.length === 0) {
        return [];
      }

      return tx.level.findMany({
        where: {
          tenantId,
          deletedAt: null,
          ...(assignedSectionIds !== null
            ? {
                sections: {
                  some: {
                    id: { in: assignedSectionIds },
                    deletedAt: null,
                  },
                },
              }
            : {}),
        },
        include: {
          _count: {
            select: {
              sections: {
                where: {
                  deletedAt: null,
                  ...(assignedSectionIds !== null ? { id: { in: assignedSectionIds } } : {}),
                },
              },
            },
          },
        },
        orderBy: { orderIndex: 'asc' },
      });
    });
  }

  // ============================================================================
  // 4. SHIFTS
  // ============================================================================

  async createShift(tenantId: string, dto: CreateShiftDto) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.shift.findFirst({
        where: { tenantId, name: dto.name, deletedAt: null },
      });
      if (existing) {
        throw new ConflictException(`Shift '${dto.name}' already exists`);
      }

      return tx.shift.create({
        data: {
          tenantId,
          name: dto.name,
          startTime: dto.startTime,
          endTime: dto.endTime,
        },
      });
    });
  }

  async listShifts(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.shift.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: { startTime: 'asc' },
      });
    });
  }

  // ============================================================================
  // 5. DEPARTMENTS
  // ============================================================================

  async createDepartment(tenantId: string, dto: CreateDepartmentDto) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.department.findFirst({
        where: { tenantId, code: dto.code, deletedAt: null },
      });
      if (existing) {
        throw new ConflictException(`Department with code '${dto.code}' already exists`);
      }

      return tx.department.create({
        data: {
          tenantId,
          name: dto.name,
          nameBn: dto.nameBn || null,
          code: dto.code,
        },
      });
    });
  }

  async listDepartments(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.department.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: { name: 'asc' },
      });
    });
  }

  // ============================================================================
  // 6. SUBJECT GROUPS
  // ============================================================================

  async createSubjectGroup(tenantId: string, dto: CreateSubjectGroupDto) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.subjectGroup.findFirst({
        where: { tenantId, code: dto.code, deletedAt: null },
      });
      if (existing) {
        throw new ConflictException(`Subject group with code '${dto.code}' already exists`);
      }

      return tx.subjectGroup.create({
        data: {
          tenantId,
          name: dto.name,
          nameBn: dto.nameBn || null,
          code: dto.code,
        },
      });
    });
  }

  async listSubjectGroups(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.subjectGroup.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: { name: 'asc' },
      });
    });
  }

  // ============================================================================
  // 7. SUBJECTS
  // ============================================================================

  async createSubject(tenantId: string, dto: CreateSubjectDto, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.subject.findFirst({
        where: { tenantId, code: dto.code },
      });
      if (existing && !existing.deletedAt) {
        throw new ConflictException(`Subject with code '${dto.code}' already exists`);
      }

      let subject;
      if (existing && existing.deletedAt) {
        subject = await tx.subject.update({
          where: { tenantId_id: { tenantId, id: existing.id } },
          data: {
            name: dto.name,
            nameBn: dto.nameBn || null,
            nameEn: dto.nameEn || null,
            nameAr: dto.nameAr || null,
            type: dto.type,
            creditHours: dto.creditHours ? Number(dto.creditHours) : null,
            passRule: dto.passRule || null,
            isOptional: dto.isOptional,
            deletedAt: null,
          },
        });
      } else {
        subject = await tx.subject.create({
          data: {
            tenantId,
            name: dto.name,
            nameBn: dto.nameBn || null,
            nameEn: dto.nameEn || null,
            nameAr: dto.nameAr || null,
            code: dto.code,
            type: dto.type,
            creditHours: dto.creditHours ? Number(dto.creditHours) : null,
            passRule: dto.passRule || null,
            isOptional: dto.isOptional,
          },
        });
      }

      if (Array.isArray(dto.levelIds) && dto.levelIds.length > 0) {
        const uniqueLevelIds = Array.from(new Set(dto.levelIds));
        const validLevels = await tx.level.findMany({
          where: { tenantId, id: { in: uniqueLevelIds }, deletedAt: null },
          select: { id: true },
        });
        for (const lvl of validLevels) {
          const existingLink = await tx.levelSubject.findFirst({
            where: {
              tenantId,
              levelId: lvl.id,
              subjectId: subject.id,
              subjectGroupId: null,
            },
          });
          if (existingLink) {
            if (existingLink.deletedAt !== null) {
              await tx.levelSubject.update({
                where: { tenantId_id: { tenantId, id: existingLink.id } },
                data: { deletedAt: null },
              });
            }
          } else {
            await tx.levelSubject.create({
              data: {
                tenantId,
                levelId: lvl.id,
                subjectId: subject.id,
                subjectGroupId: null,
                marksDistribution: {},
              },
            });
          }
        }
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: ACADEMIC_AUDIT_ACTIONS.SUBJECT_CREATED,
        entityType: 'Subject',
        entityId: subject.id,
        newValues: { name: subject.name, code: subject.code, levelIds: dto.levelIds ?? [] },
      });

      return subject;
    });
  }

  async listSubjects(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.subject.findMany({
        where: { tenantId, deletedAt: null },
        include: {
          levelSubjects: {
            where: { deletedAt: null },
            select: {
              id: true,
              levelId: true,
              level: {
                select: {
                  id: true,
                  name: true,
                  nameBn: true,
                  code: true,
                },
              },
            },
          },
        },
        orderBy: { code: 'asc' },
      });
    });
  }

  async updateSubject(tenantId: string, id: string, dto: UpdateSubjectDto, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const subject = await tx.subject.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!subject) {
        throw new NotFoundException(`Subject '${id}' not found`);
      }

      if (dto.code && dto.code !== subject.code) {
        const duplicate = await tx.subject.findFirst({
          where: { tenantId, code: dto.code, deletedAt: null, NOT: { id } },
        });
        if (duplicate) {
          throw new ConflictException(`Subject with code '${dto.code}' already exists`);
        }
      }

      const updated = await tx.subject.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          name: dto.name ?? subject.name,
          nameBn: dto.nameBn !== undefined ? dto.nameBn : subject.nameBn,
          nameEn: dto.nameEn !== undefined ? dto.nameEn : subject.nameEn,
          nameAr: dto.nameAr !== undefined ? dto.nameAr : subject.nameAr,
          code: dto.code ?? subject.code,
          type: dto.type ?? subject.type,
          creditHours: dto.creditHours !== undefined ? dto.creditHours : subject.creditHours,
          passRule: dto.passRule !== undefined ? dto.passRule : subject.passRule,
          isOptional: dto.isOptional !== undefined ? dto.isOptional : subject.isOptional,
        },
      });

      if (Array.isArray(dto.levelIds)) {
        const desiredSet = new Set(dto.levelIds);
        const existingLinks = await tx.levelSubject.findMany({
          where: { tenantId, subjectId: id, subjectGroupId: null },
        });

        // Soft-delete links no longer selected
        for (const link of existingLinks) {
          if (link.deletedAt === null && !desiredSet.has(link.levelId)) {
            await tx.levelSubject.update({
              where: { tenantId_id: { tenantId, id: link.id } },
              data: { deletedAt: new Date() },
            });
          }
        }

        if (desiredSet.size > 0) {
          const validLevels = await tx.level.findMany({
            where: { tenantId, id: { in: Array.from(desiredSet) }, deletedAt: null },
            select: { id: true },
          });
          const existingByLevelId = new Map(existingLinks.map((l) => [l.levelId, l]));
          for (const lvl of validLevels) {
            const existingLink = existingByLevelId.get(lvl.id);
            if (existingLink) {
              if (existingLink.deletedAt !== null) {
                await tx.levelSubject.update({
                  where: { tenantId_id: { tenantId, id: existingLink.id } },
                  data: { deletedAt: null },
                });
              }
            } else {
              await tx.levelSubject.create({
                data: {
                  tenantId,
                  levelId: lvl.id,
                  subjectId: id,
                  subjectGroupId: null,
                  marksDistribution: {},
                },
              });
            }
          }
        }
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: ACADEMIC_AUDIT_ACTIONS.SUBJECT_UPDATED,
        entityType: 'Subject',
        entityId: id,
        oldValues: { name: subject.name, code: subject.code },
        newValues: {
          name: updated.name,
          code: updated.code,
          ...(Array.isArray(dto.levelIds) ? { levelIds: dto.levelIds } : {}),
        },
      });

      return updated;
    });
  }

  async deleteSubject(tenantId: string, id: string, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const subject = await tx.subject.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!subject) {
        throw new NotFoundException(`Subject '${id}' not found`);
      }

      const hasLevelSubject = await tx.levelSubject.findFirst({
        where: { tenantId, subjectId: id, deletedAt: null },
      });
      if (hasLevelSubject) {
        throw new ConflictException('Cannot delete subject: Level curriculum mappings exist');
      }

      const hasTeachers = await tx.sectionSubjectTeacher.findFirst({
        where: { tenantId, subjectId: id, deletedAt: null },
      });
      if (hasTeachers) {
        throw new ConflictException('Cannot delete subject: Active teacher assignments exist');
      }

      await tx.subject.update({
        where: { tenantId_id: { tenantId, id } },
        data: { deletedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: ACADEMIC_AUDIT_ACTIONS.SUBJECT_DELETED,
        entityType: 'Subject',
        entityId: id,
      });

      return { success: true };
    });
  }

  // ============================================================================
  // 8. SECTIONS
  // ============================================================================

  async createSection(tenantId: string, dto: CreateSectionDto, actorId: string, canManage = true) {
    return this.tenantDb.run(tenantId, async (tx) => {
      // Validate Academic Year
      const year = await tx.academicYear.findFirst({
        where: { tenantId, id: dto.academicYearId, deletedAt: null },
      });
      if (!year) {
        throw new NotFoundException(`Academic year '${dto.academicYearId}' not found`);
      }
      if (year.status === 'CLOSED' && !canManage) {
        throw new ForbiddenException('Forbidden: Cannot add sections to a closed academic year');
      }

      // Validate Level
      const level = await tx.level.findFirst({
        where: { tenantId, id: dto.levelId, deletedAt: null },
      });
      if (!level) {
        throw new NotFoundException(`Level '${dto.levelId}' not found`);
      }

      // Validate Shift
      const shift = await tx.shift.findFirst({
        where: { tenantId, id: dto.shiftId, deletedAt: null },
      });
      if (!shift) {
        throw new NotFoundException(`Shift '${dto.shiftId}' not found`);
      }

      // Check unique constraint [tenantId, academicYearId, levelId, shiftId, name]
      const existing = await tx.section.findFirst({
        where: {
          tenantId,
          academicYearId: dto.academicYearId,
          levelId: dto.levelId,
          shiftId: dto.shiftId,
          name: dto.name,
          deletedAt: null,
        },
      });
      if (existing) {
        throw new ConflictException(
          `Section '${dto.name}' already exists in this level, year and shift`,
        );
      }

      const section = await tx.section.create({
        data: {
          tenantId,
          academicYearId: dto.academicYearId,
          levelId: dto.levelId,
          shiftId: dto.shiftId,
          name: dto.name,
          capacity: dto.capacity,
          classTeacherId: dto.classTeacherId || null,
          attendanceMode: dto.attendanceMode ?? 'DAILY',
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: ACADEMIC_AUDIT_ACTIONS.SECTION_CREATED,
        entityType: 'Section',
        entityId: section.id,
        newValues: {
          name: section.name,
          capacity: section.capacity,
          attendanceMode: section.attendanceMode,
        },
      });

      return section;
    });
  }

  async listSections(
    tenantId: string,
    levelId?: string,
    academicYearId?: string,
    principal?: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const assignedSectionIds = await this.resolveTeacherScopedSectionIds(tx, tenantId, principal);
      if (assignedSectionIds !== null && assignedSectionIds.length === 0) {
        return [];
      }

      const role = (principal?.role ?? '').toUpperCase();
      let scopedTeacherId: string | null = null;
      if (principal && (role === 'TEACHER' || role === 'CLASS_TEACHER')) {
        const teacherRow = await tx.teacher.findFirst({
          where: { tenantId, userId: principal.userId, deletedAt: null },
          select: { id: true },
        });
        scopedTeacherId = teacherRow?.id ?? null;
      }

      return tx.section.findMany({
        where: {
          tenantId,
          deletedAt: null,
          ...(levelId ? { levelId } : {}),
          ...(academicYearId ? { academicYearId } : {}),
          ...(assignedSectionIds !== null ? { id: { in: assignedSectionIds } } : {}),
        },
        include: {
          level: true,
          shift: true,
          academicYear: true,
          classTeacher: {
            select: {
              id: true,
              nameBn: true,
              nameEn: true,
              designation: true,
            },
          },
          sectionSubjectTeachers: {
            where: {
              deletedAt: null,
              ...(scopedTeacherId ? { teacherId: scopedTeacherId } : {}),
            },
            include: {
              subject: {
                select: {
                  id: true,
                  name: true,
                  nameBn: true,
                  code: true,
                },
              },
              teacher: {
                select: {
                  id: true,
                  nameEn: true,
                  nameBn: true,
                },
              },
            },
          },
        },
        orderBy: { name: 'asc' },
      });
    });
  }

  async updateSection(
    tenantId: string,
    id: string,
    dto: UpdateSectionDto,
    actorId: string,
    canManage = true,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const section = await tx.section.findFirst({
        where: { tenantId, id, deletedAt: null },
        include: { academicYear: true },
      });
      if (!section) {
        throw new NotFoundException(`Section '${id}' not found`);
      }

      if (section.academicYear.status === 'CLOSED' && !canManage) {
        throw new ForbiddenException(
          'Forbidden: Modifying sections in a closed year requires explicit academic.manage permission',
        );
      }

      // If classTeacherId is provided, verify teacher exists in this tenant
      let targetClassTeacherId: string | null | undefined = section.classTeacherId;
      if (dto.classTeacherId !== undefined) {
        if (dto.classTeacherId === null) {
          targetClassTeacherId = null;
        } else {
          const teacherExists = await tx.teacher.findFirst({
            where: { tenantId, id: dto.classTeacherId, deletedAt: null },
            select: { id: true },
          });
          if (!teacherExists) {
            throw new BadRequestException(
              `Teacher with ID '${dto.classTeacherId}' not found in this institution`,
            );
          }
          targetClassTeacherId = dto.classTeacherId;
        }
      }

      const updated = await tx.section.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          name: dto.name ?? section.name,
          capacity: dto.capacity ?? section.capacity,
          classTeacherId: targetClassTeacherId,
          shiftId: dto.shiftId ?? section.shiftId,
          attendanceMode: dto.attendanceMode ?? section.attendanceMode,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: ACADEMIC_AUDIT_ACTIONS.SECTION_UPDATED,
        entityType: 'Section',
        entityId: section.id,
        oldValues: {
          name: section.name,
          capacity: section.capacity,
          classTeacherId: section.classTeacherId,
          attendanceMode: section.attendanceMode,
        },
        newValues: {
          name: updated.name,
          capacity: updated.capacity,
          classTeacherId: updated.classTeacherId,
          attendanceMode: updated.attendanceMode,
        },
      });

      return updated;
    });
  }

  async deleteSection(tenantId: string, id: string, actorId: string, canManage = true) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const section = await tx.section.findFirst({
        where: { tenantId, id, deletedAt: null },
        include: { academicYear: true },
      });
      if (!section) {
        throw new NotFoundException(`Section '${id}' not found`);
      }

      if (section.academicYear.status === 'CLOSED' && !canManage) {
        throw new ForbiddenException(
          'Forbidden: Modifying sections in a closed year requires explicit academic.manage permission',
        );
      }

      // Check referential integrity: student enrollments
      const hasEnrollments = await tx.studentEnrollment.findFirst({
        where: { tenantId, sectionId: id, status: 'ACTIVE' },
      });
      if (hasEnrollments) {
        throw new ConflictException(
          'Cannot delete section: Active student enrollments exist in this section',
        );
      }

      // Soft delete
      await tx.section.update({
        where: { tenantId_id: { tenantId, id } },
        data: { deletedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: ACADEMIC_AUDIT_ACTIONS.SECTION_DELETED,
        entityType: 'Section',
        entityId: section.id,
      });

      return { success: true };
    });
  }

  // ============================================================================
  // 9. LEVEL SUBJECTS (CURRICULUM MAPPING)
  // ============================================================================

  async assignLevelSubject(tenantId: string, dto: CreateLevelSubjectDto) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const level = await tx.level.findFirst({
        where: { tenantId, id: dto.levelId, deletedAt: null },
      });
      if (!level) throw new NotFoundException(`Level '${dto.levelId}' not found`);

      const subject = await tx.subject.findFirst({
        where: { tenantId, id: dto.subjectId, deletedAt: null },
      });
      if (!subject) throw new NotFoundException(`Subject '${dto.subjectId}' not found`);

      if (dto.subjectGroupId) {
        const group = await tx.subjectGroup.findFirst({
          where: { tenantId, id: dto.subjectGroupId, deletedAt: null },
        });
        if (!group) throw new NotFoundException(`Subject Group '${dto.subjectGroupId}' not found`);
      }

      const existing = await tx.levelSubject.findFirst({
        where: {
          tenantId,
          levelId: dto.levelId,
          subjectId: dto.subjectId,
          subjectGroupId: dto.subjectGroupId || null,
          deletedAt: null,
        },
      });
      if (existing) {
        throw new ConflictException('This subject is already assigned to this level/group');
      }

      return tx.levelSubject.create({
        data: {
          tenantId,
          levelId: dto.levelId,
          subjectId: dto.subjectId,
          subjectGroupId: dto.subjectGroupId || null,
          marksDistribution: (dto.marksDistribution as Prisma.InputJsonValue) || {},
        },
      });
    });
  }

  async listLevelSubjects(tenantId: string, levelId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const level = await tx.level.findFirst({
        where: { tenantId, id: levelId, deletedAt: null },
      });
      if (!level) throw new NotFoundException(`Level '${levelId}' not found`);

      return tx.levelSubject.findMany({
        where: { tenantId, levelId, deletedAt: null },
        include: { subject: true, subjectGroup: true },
      });
    });
  }

  async removeLevelSubject(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const record = await tx.levelSubject.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!record) throw new NotFoundException(`Level subject '${id}' not found`);

      return tx.levelSubject.update({
        where: { tenantId_id: { tenantId, id } },
        data: { deletedAt: new Date() },
      });
    });
  }

  // ============================================================================
  // 10. TEACHER ASSIGNMENTS
  // ============================================================================

  async assignSectionTeacher(tenantId: string, dto: AssignSectionTeacherDto, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const section = await tx.section.findFirst({
        where: { tenantId, id: dto.sectionId, deletedAt: null },
      });
      if (!section) throw new NotFoundException(`Section '${dto.sectionId}' not found`);

      const subject = await tx.subject.findFirst({
        where: { tenantId, id: dto.subjectId, deletedAt: null },
      });
      if (!subject) throw new NotFoundException(`Subject '${dto.subjectId}' not found`);

      const teacher = await tx.teacher.findFirst({
        where: { tenantId, id: dto.teacherId, deletedAt: null },
        select: { id: true },
      });
      if (!teacher) throw new NotFoundException(`Teacher '${dto.teacherId}' not found`);

      const existing = await tx.sectionSubjectTeacher.findFirst({
        where: {
          tenantId,
          sectionId: dto.sectionId,
          subjectId: dto.subjectId,
          teacherId: dto.teacherId,
        },
      });
      if (existing) {
        if (existing.deletedAt === null) {
          return existing;
        }
        const restored = await tx.sectionSubjectTeacher.update({
          where: { tenantId_id: { tenantId, id: existing.id } },
          data: { deletedAt: null },
        });
        await this.auditService.record(tx, {
          tenantId,
          userId: actorId,
          action: ACADEMIC_AUDIT_ACTIONS.TEACHER_ASSIGNED,
          entityType: 'SectionSubjectTeacher',
          entityId: restored.id,
          newValues: {
            sectionId: dto.sectionId,
            subjectId: dto.subjectId,
            teacherId: dto.teacherId,
            restored: true,
          },
        });
        return restored;
      }

      const assignment = await tx.sectionSubjectTeacher.create({
        data: {
          tenantId,
          sectionId: dto.sectionId,
          subjectId: dto.subjectId,
          teacherId: dto.teacherId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: ACADEMIC_AUDIT_ACTIONS.TEACHER_ASSIGNED,
        entityType: 'SectionSubjectTeacher',
        entityId: assignment.id,
        newValues: { sectionId: dto.sectionId, subjectId: dto.subjectId, teacherId: dto.teacherId },
      });

      return assignment;
    });
  }

  async listTeacherAssignments(
    tenantId: string,
    teacherId: string,
    principal?: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const role = (principal?.role ?? '').toUpperCase();
      if (principal && (role === 'TEACHER' || role === 'CLASS_TEACHER')) {
        const selfTeacher = await tx.teacher.findFirst({
          where: { tenantId, userId: principal.userId, deletedAt: null },
          select: { id: true },
        });
        if (!selfTeacher || selfTeacher.id !== teacherId) {
          throw new ForbiddenException('You can only view your own subject assignments');
        }
      }

      return tx.sectionSubjectTeacher.findMany({
        where: { tenantId, teacherId, deletedAt: null },
        include: {
          subject: {
            select: { id: true, name: true, nameBn: true, code: true },
          },
          section: {
            select: {
              id: true,
              name: true,
              levelId: true,
              attendanceMode: true,
              level: { select: { id: true, name: true, nameBn: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });
    });
  }

  async removeSectionTeacherAssignment(tenantId: string, assignmentId: string, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.sectionSubjectTeacher.findFirst({
        where: { tenantId, id: assignmentId, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundException(`Teacher assignment '${assignmentId}' not found`);
      }

      await tx.sectionSubjectTeacher.update({
        where: { tenantId_id: { tenantId, id: assignmentId } },
        data: { deletedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: 'ACADEMIC_TEACHER_UNASSIGNED',
        entityType: 'SectionSubjectTeacher',
        entityId: existing.id,
        oldValues: {
          sectionId: existing.sectionId,
          subjectId: existing.subjectId,
          teacherId: existing.teacherId,
        },
      });

      return { success: true };
    });
  }

  async listSectionSubjectTeachers(tenantId: string, sectionId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const section = await tx.section.findFirst({
        where: { tenantId, id: sectionId, deletedAt: null },
      });
      if (!section) throw new NotFoundException(`Section '${sectionId}' not found`);

      return tx.sectionSubjectTeacher.findMany({
        where: { tenantId, sectionId, deletedAt: null },
        include: { subject: true },
      });
    });
  }

  // ============================================================================
  // PLAN UPGRADE REQUESTS (TENANT CONTEXT)
  // ============================================================================

  async createPlanUpgradeRequest(
    tenantId: string,
    actorId: string,
    dto: {
      requestedType: 'KG' | 'SCHOOL' | 'MADRASA' | 'COLLEGE' | 'POLYTECHNIC';
      requestedPlan: string;
      reason?: string | null;
    },
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
        select: { plan: true, institutionType: true },
      });

      if (!tenant) {
        throw new NotFoundException(`Tenant '${tenantId}' not found`);
      }

      // Check if there is already a pending request for this tenant
      const existingPending = await tx.planUpgradeRequest.findFirst({
        where: {
          tenantId,
          status: 'PENDING',
        },
      });

      if (existingPending) {
        throw new ConflictException(
          'আপনার একটি প্ল্যান আপগ্রেড অনুরোধ ইতিমধ্যে প্রক্রিয়াধীন (Pending) রয়েছে। সুপার অ্যাডমিনের অনুমোদনের জন্য অপেক্ষা করুন।',
        );
      }

      const request = await tx.planUpgradeRequest.create({
        data: {
          tenantId,
          requestedPlan: dto.requestedPlan,
          requestedType: dto.requestedType,
          currentPlan: tenant.plan,
          currentType: tenant.institutionType,
          reason: dto.reason || null,
          status: 'PENDING',
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: 'PLAN_UPGRADE_REQUEST_SUBMITTED',
        entityType: 'PlanUpgradeRequest',
        entityId: request.id,
        newValues: {
          requestedPlan: dto.requestedPlan,
          requestedType: dto.requestedType,
          reason: dto.reason,
        },
      });

      return request;
    });
  }

  async getMyPlanUpgradeRequests(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.planUpgradeRequest.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        take: 20,
      });
    });
  }
}
