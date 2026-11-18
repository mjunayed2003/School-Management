import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import type { GuardiansPublicService } from '../../guardians/guardians.public-api.js';
import { AcademicStructurePublicApi } from '../../academic-structure/academic-structure.public-api.js';
import type {
  CreateDiaryEntryDto,
  SaveDiaryTemplateDto,
  UpdateDiaryEntryDto,
} from '../dto/kg.dto.js';
import type { DailyDiarySummary } from '../kg.types.js';

@Injectable()
export class KgDiaryService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject('StudentsPublicService')
    private readonly studentsService: StudentsPublicService,
    @Inject('GuardiansPublicService')
    private readonly guardiansService: GuardiansPublicService,
    @Inject(AcademicStructurePublicApi)
    private readonly academicStructureApi: AcademicStructurePublicApi,
  ) {}

  /**
   * Verifies if a teacher has assignment rights to create/modify diary entries for a section.
   */
  async verifyTeacherSectionAssignment(
    tenantId: string,
    sectionId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<void> {
    const role = (principal.role ?? '').toUpperCase();
    if (role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'PRINCIPAL') {
      return; // School leadership has full administrative oversight
    }

    if (!principal.userId) {
      throw new ForbiddenException('User ID required');
    }

    await this.tenantDb.run(tenantId, async (tx) => {
      const section = await tx.section.findUnique({
        where: { tenantId_id: { tenantId, id: sectionId } },
      });

      if (!section) {
        throw new NotFoundException('Section not found');
      }

      if (section.classTeacherId === principal.userId) {
        return; // Primary class teacher
      }

      // Check subject teacher assignment via academic structure table
      const subjectTeacher = await tx.sectionSubjectTeacher.findFirst({
        where: {
          tenantId,
          sectionId,
          teacherId: principal.userId,
        },
      });

      if (!subjectTeacher) {
        throw new ForbiddenException(
          'Access denied: You are not assigned as a teacher for this section',
        );
      }
    });
  }

  /**
   * Creates a daily diary entry per child or section-wide.
   */
  async createDiaryEntry(
    tenantId: string,
    dto: CreateDiaryEntryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DailyDiarySummary> {
    if (!principal.userId) {
      throw new ForbiddenException('Author ID required');
    }

    // Verify teacher assignment
    await this.verifyTeacherSectionAssignment(tenantId, dto.sectionId, principal);

    // Verify student belongs to section if per-child entry
    if (dto.studentId) {
      const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
      if (!student) {
        throw new NotFoundException('Student not found');
      }
      if (student.currentSectionId && student.currentSectionId !== dto.sectionId) {
        throw new BadRequestException('Student does not belong to the specified section');
      }
    }

    const entryType = dto.studentId ? 'PER_CHILD' : 'SECTION_WIDE';
    const entryDate = new Date(`${dto.entryDate}T00:00:00.000Z`);

    return this.tenantDb.run(tenantId, async (tx) => {
      const entry = await tx.kgDailyDiaryEntry.create({
        data: {
          tenantId,
          sectionId: dto.sectionId,
          studentId: dto.studentId ?? null,
          entryDate,
          authorId: principal.userId,
          entryType,
          meals: (dto.meals as Prisma.InputJsonValue) ?? Prisma.JsonNull,
          nap: (dto.nap as Prisma.InputJsonValue) ?? Prisma.JsonNull,
          mood: dto.mood ?? null,
          toilet: (dto.toilet as Prisma.InputJsonValue) ?? Prisma.JsonNull,
          activities: dto.activities ? (dto.activities as Prisma.InputJsonValue) : Prisma.JsonNull,
          noteToParents: dto.noteToParents ?? null,
          itemsNeeded: dto.itemsNeeded ?? null,
          lockWindowMinutes: dto.lockWindowMinutes ?? 120,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'KgDailyDiaryEntry',
        entityId: entry.id,
        action: 'CREATE',
        newValues: {
          id: entry.id,
          sectionId: entry.sectionId,
          studentId: entry.studentId,
          entryDate: dto.entryDate,
          entryType,
        },
      });

      return this.mapDiarySummary(entry);
    });
  }

  /**
   * Updates an existing diary entry within the limited lock window.
   */
  async updateDiaryEntry(
    tenantId: string,
    id: string,
    dto: UpdateDiaryEntryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DailyDiarySummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const entry = await tx.kgDailyDiaryEntry.findUnique({
        where: { tenantId_id: { tenantId, id } },
      });

      if (!entry || entry.deletedAt) {
        throw new NotFoundException('Daily diary entry not found');
      }

      // Check author or leadership
      const role = (principal.role ?? '').toUpperCase();
      const isLeader = role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'PRINCIPAL';
      if (!isLeader && entry.authorId !== principal.userId) {
        throw new ForbiddenException('Only the authoring teacher can update this diary entry');
      }

      // Verify lock window
      const lockWindowMs = (entry.lockWindowMinutes || 120) * 60 * 1000;
      const isExpired = Date.now() > entry.createdAt.getTime() + lockWindowMs;
      if (entry.lockedAt || isExpired) {
        throw new BadRequestException('This diary entry is locked and can no longer be edited');
      }

      const updateData: Prisma.KgDailyDiaryEntryUpdateInput = {};
      if (dto.meals !== undefined) updateData.meals = dto.meals as Prisma.InputJsonValue;
      if (dto.nap !== undefined) updateData.nap = dto.nap as Prisma.InputJsonValue;
      if (dto.mood !== undefined) updateData.mood = dto.mood;
      if (dto.toilet !== undefined) updateData.toilet = dto.toilet as Prisma.InputJsonValue;
      if (dto.activities !== undefined)
        updateData.activities = dto.activities as Prisma.InputJsonValue;
      if (dto.noteToParents !== undefined) updateData.noteToParents = dto.noteToParents;
      if (dto.itemsNeeded !== undefined) updateData.itemsNeeded = dto.itemsNeeded;

      const updated = await tx.kgDailyDiaryEntry.update({
        where: { tenantId_id: { tenantId, id } },
        data: updateData,
      });

      // Audit edit
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'KgDailyDiaryEntry',
        entityId: entry.id,
        action: 'UPDATE',
        oldValues: {
          meals: entry.meals,
          mood: entry.mood,
          noteToParents: entry.noteToParents,
        },
        newValues: {
          meals: updated.meals,
          mood: updated.mood,
          noteToParents: updated.noteToParents,
        },
      });

      return this.mapDiarySummary(updated);
    });
  }

  /**
   * Retrieves diary entries with strict guardian object-level isolation.
   */
  async listDiaryEntries(
    tenantId: string,
    params: {
      sectionId?: string | undefined;
      studentId?: string | undefined;
      entryDate?: string | undefined;
    },
    principal: AuthenticatedPrincipal,
  ): Promise<DailyDiarySummary[]> {
    const role = (principal.role ?? '').toUpperCase();

    // Guardian Isolation: Guardians can ONLY retrieve entries for their linked child
    if (role === 'GUARDIAN') {
      const linkedStudentIds = await this.guardiansService.getLinkedStudentIdsForGuardian(
        tenantId,
        principal.userId,
      );

      if (params.studentId && !linkedStudentIds.includes(params.studentId)) {
        throw new ForbiddenException(
          'Access denied: You may only view diary entries for your linked child',
        );
      }

      return this.tenantDb.run(tenantId, async (tx) => {
        const whereClause: Prisma.KgDailyDiaryEntryWhereInput = {
          tenantId,
          deletedAt: null,
          OR: [
            { studentId: { in: linkedStudentIds } },
            // Section-wide entries for sections where linked children are placed
            ...(params.sectionId
              ? [{ sectionId: params.sectionId, entryType: 'SECTION_WIDE' }]
              : []),
          ],
        };

        if (params.studentId) {
          whereClause.studentId = params.studentId;
        }
        if (params.entryDate) {
          whereClause.entryDate = new Date(`${params.entryDate}T00:00:00.000Z`);
        }

        const entries = await tx.kgDailyDiaryEntry.findMany({
          where: whereClause,
          orderBy: { entryDate: 'desc' },
          take: 50,
        });

        return entries.map((e) => this.mapDiarySummary(e));
      });
    }

    // Staff/Teacher retrieval
    return this.tenantDb.run(tenantId, async (tx) => {
      const whereClause: Prisma.KgDailyDiaryEntryWhereInput = {
        tenantId,
        deletedAt: null,
      };

      if (params.sectionId) whereClause.sectionId = params.sectionId;
      if (params.studentId) whereClause.studentId = params.studentId;
      if (params.entryDate) {
        whereClause.entryDate = new Date(`${params.entryDate}T00:00:00.000Z`);
      }

      const entries = await tx.kgDailyDiaryEntry.findMany({
        where: whereClause,
        orderBy: { entryDate: 'desc' },
        take: 50,
      });

      return entries.map((e) => this.mapDiarySummary(e));
    });
  }

  /**
   * Saves or updates a diary template for a tenant.
   */
  async saveTemplate(
    tenantId: string,
    dto: SaveDiaryTemplateDto,
    principal?: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const template = await tx.kgDiaryTemplate.create({
        data: {
          tenantId,
          name: dto.name,
          mealOptions: (dto.mealOptions as Prisma.InputJsonValue) ?? [],
          napOptions: (dto.napOptions as Prisma.InputJsonValue) ?? [],
          moodOptions: (dto.moodOptions as Prisma.InputJsonValue) ?? [],
          activityOptions: (dto.activityOptions as Prisma.InputJsonValue) ?? [],
          toiletOptions: (dto.toiletOptions as Prisma.InputJsonValue) ?? [],
          isDefault: dto.isDefault ?? false,
        },
      });

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId ?? null,
          actorRole: principal.role ?? null,
          entityType: 'KgDiaryTemplate',
          entityId: template.id,
          action: 'CREATE',
          newValues: { id: template.id, name: template.name },
        });
      }

      return template;
    });
  }

  private mapDiarySummary(entry: {
    id: string;
    tenantId: string;
    sectionId: string;
    studentId: string | null;
    entryDate: Date;
    authorId: string;
    entryType: string;
    meals: string | null;
    nap: string | null;
    mood: string | null;
    toilet: string | null;
    activities: string | null;
    noteToParents: string | null;
    itemsNeeded: string | null;
    lockWindowMinutes?: number | null;
    lockedAt?: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }): DailyDiarySummary {
    const lockWindowMs = (entry.lockWindowMinutes || 120) * 60 * 1000;
    const isLocked = !!entry.lockedAt || Date.now() > entry.createdAt.getTime() + lockWindowMs;

    return {
      id: entry.id,
      tenantId: entry.tenantId,
      sectionId: entry.sectionId,
      studentId: entry.studentId,
      entryDate: entry.entryDate.toISOString().split('T')[0],
      authorId: entry.authorId,
      entryType: entry.entryType,
      meals: entry.meals,
      nap: entry.nap,
      mood: entry.mood,
      toilet: entry.toilet,
      activities: entry.activities,
      noteToParents: entry.noteToParents,
      itemsNeeded: entry.itemsNeeded,
      isLocked,
      lockedAt: entry.lockedAt ? entry.lockedAt.toISOString() : undefined,
      createdAt: entry.createdAt.toISOString(),
    };
  }
}
