import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import { TimetableSolverService } from './timetable-solver.service.js';
import { TimetableConstraintValidatorService } from './timetable-constraint-validator.service.js';
import type {
  AddTimetableSlotDto,
  CreateTimetableDto,
  PublishTimetableDto,
  UpdateTimetableSlotDto,
} from '../dto/timetable.dto.js';
import type { GenerateTimetableDto } from '../dto/generator.dto.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { DayOfWeek, SoftConstraintWeights, SolverResult } from '../timetable.types.js';
import { DEFAULT_SOFT_WEIGHTS } from '../timetable.types.js';
import type { TeachersPublicService } from '../../teachers/teachers.public-api.js';
import type { NotificationsPublicService } from '../../notifications/notifications.public-api.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';

@Injectable()
export class TimetableService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(TimetableSolverService)
    private readonly solverService: TimetableSolverService,
    @Inject(TimetableConstraintValidatorService)
    private readonly validator: TimetableConstraintValidatorService,
    @Optional()
    @Inject('TeachersPublicService')
    private readonly teachersService?: TeachersPublicService,
    @Optional()
    @Inject('StudentsPublicService')
    private readonly studentsService?: StudentsPublicService,
    @Optional()
    @Inject('NotificationsPublicService')
    private readonly notificationsService?: NotificationsPublicService,
  ) {}

  // ==========================================================================
  // Timetable Lifecycle
  // ==========================================================================

  async createTimetable(
    tenantId: string,
    dto: CreateTimetableDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      // Find latest version number for this academic year & shift
      const latest = await tx.timetable.findFirst({
        where: { tenantId, academicYearId: dto.academicYearId, shiftId: dto.shiftId },
        orderBy: { versionNumber: 'desc' },
      });
      const nextVersion = (latest?.versionNumber ?? 0) + 1;

      const created = await tx.timetable.create({
        data: {
          tenantId,
          academicYearId: dto.academicYearId,
          shiftId: dto.shiftId,
          title: dto.title,
          versionNumber: nextVersion,
          status: 'DRAFT',
          effectiveFrom: new Date(dto.effectiveFrom),
          effectiveTo: dto.effectiveTo ? new Date(dto.effectiveTo) : null,
        },
      });

      await tx.timetableAuditLog.create({
        data: {
          tenantId,
          timetableId: created.id,
          action: 'CREATED',
          actorId: principal.userId,
          details: { title: dto.title, versionNumber: nextVersion } as Prisma.InputJsonValue,
        },
      });

      return created;
    });
  }

  async getTimetableById(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const timetable = await tx.timetable.findFirst({
        where: { tenantId, id },
        include: {
          shift: {
            include: {
              periods: { orderBy: { periodNumber: 'asc' } },
            },
          },
          slots: {
            include: {
              period: true,
              room: true,
            },
            orderBy: [{ dayOfWeek: 'asc' }, { period: { periodNumber: 'asc' } }],
          },
        },
      });

      if (!timetable) {
        throw new NotFoundException(`Timetable '${id}' not found`);
      }

      // Enrich slots with section, subject, and teacher labels when relational models exist in tx
      let sectionMap = new Map<string, { id: string; name: string }>();
      let subjectMap = new Map<
        string,
        { id: string; name: string; nameEn: string | null; nameBn: string | null }
      >();
      let teacherMap = new Map<
        string,
        { id: string; nameEn: string; nameBn: string | null; designation: string }
      >();

      if (timetable.slots.length > 0) {
        const sectionIds = Array.from(new Set(timetable.slots.map((s) => s.sectionId)));
        const subjectIds = Array.from(new Set(timetable.slots.map((s) => s.subjectId)));
        const teacherIds = Array.from(new Set(timetable.slots.map((s) => s.teacherId)));

        const txAny = tx as unknown as {
          section?: { findMany: (q: unknown) => Promise<Array<{ id: string; name: string }>> };
          subject?: {
            findMany: (
              q: unknown,
            ) => Promise<
              Array<{ id: string; name: string; nameEn: string | null; nameBn: string | null }>
            >;
          };
          teacher?: {
            findMany: (
              q: unknown,
            ) => Promise<
              Array<{ id: string; nameEn: string; nameBn: string | null; designation: string }>
            >;
          };
        };

        const [secRows, subRows, tchRows] = await Promise.all([
          typeof txAny.section?.findMany === 'function'
            ? txAny.section.findMany({
                where: { tenantId, id: { in: sectionIds } },
                select: { id: true, name: true },
              })
            : Promise.resolve([]),
          typeof txAny.subject?.findMany === 'function'
            ? txAny.subject.findMany({
                where: { tenantId, id: { in: subjectIds } },
                select: { id: true, name: true, nameEn: true, nameBn: true },
              })
            : Promise.resolve([]),
          typeof txAny.teacher?.findMany === 'function'
            ? txAny.teacher.findMany({
                where: { tenantId, id: { in: teacherIds } },
                select: { id: true, nameEn: true, nameBn: true, designation: true },
              })
            : Promise.resolve([]),
        ]);

        sectionMap = new Map(secRows.map((r) => [r.id, r]));
        subjectMap = new Map(subRows.map((r) => [r.id, r]));
        teacherMap = new Map(tchRows.map((r) => [r.id, r]));
      }

      return {
        ...timetable,
        slots: timetable.slots.map((slot) => ({
          ...slot,
          section: sectionMap.get(slot.sectionId) ?? null,
          subject: subjectMap.get(slot.subjectId) ?? null,
          teacher: teacherMap.get(slot.teacherId) ?? null,
        })),
      };
    });
  }

  async deleteTimetable(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const timetable = await tx.timetable.findFirst({ where: { tenantId, id } });
      if (!timetable) {
        throw new NotFoundException(`Timetable '${id}' not found`);
      }
      if (timetable.status === 'PUBLISHED') {
        throw new BadRequestException('Published timetables cannot be deleted directly');
      }
      await tx.timetable.delete({ where: { tenantId_id: { tenantId, id } } });
      return { success: true };
    });
  }

  async listTimetables(tenantId: string, academicYearId?: string, status?: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.timetable.findMany({
        where: {
          tenantId,
          ...(academicYearId ? { academicYearId } : {}),
          ...(status ? { status } : {}),
        },
        include: {
          shift: true,
        },
        orderBy: { createdAt: 'desc' },
      });
    });
  }

  // ==========================================================================
  // Automated Suggestion Engine
  // ==========================================================================

  async generateDraftTimetable(
    tenantId: string,
    dto: GenerateTimetableDto,
    principal: AuthenticatedPrincipal,
    saveToDraft: boolean = true,
  ): Promise<SolverResult> {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const timetable = await tx.timetable.findFirst({
        where: { tenantId, id: dto.timetableId },
        include: { shift: { include: { periods: true } } },
      });
      if (!timetable) {
        throw new NotFoundException(`Timetable '${dto.timetableId}' not found`);
      }

      if (timetable.status === 'PUBLISHED') {
        throw new BadRequestException(
          'Cannot run suggestion generator on an already PUBLISHED timetable. Clone to a DRAFT version first.',
        );
      }

      // 1. Gather solver inputs
      const operatingDays = (timetable.shift.operatingDays as DayOfWeek[]) || [
        'SUNDAY',
        'MONDAY',
        'TUESDAY',
        'WEDNESDAY',
        'THURSDAY',
      ];
      const periods = timetable.shift.periods.map((p) => ({
        id: p.id,
        periodNumber: p.periodNumber,
        isBreak: p.isBreak,
      }));
      const rooms = await tx.timetableRoom.findMany({
        where: { tenantId, isActive: true },
      });
      const teachingLoads = await tx.teachingLoad.findMany({
        where: { tenantId, academicYearId: timetable.academicYearId },
      });
      const unavail = await tx.teacherAvailability.findMany({
        where: { tenantId, isAvailable: false },
      });

      const weights: SoftConstraintWeights = {
        teacherMaxPeriodsPerDayWeight:
          dto.teacherMaxPeriodsPerDayWeight ?? DEFAULT_SOFT_WEIGHTS.teacherMaxPeriodsPerDayWeight,
        maxPeriodsPerDayThreshold:
          dto.maxPeriodsPerDayThreshold ?? DEFAULT_SOFT_WEIGHTS.maxPeriodsPerDayThreshold,
        noGapsWeight: dto.noGapsWeight ?? DEFAULT_SOFT_WEIGHTS.noGapsWeight,
        labInLabRoomWeight: dto.labInLabRoomWeight ?? DEFAULT_SOFT_WEIGHTS.labInLabRoomWeight,
        consecutiveForPracticalsWeight:
          dto.consecutiveForPracticalsWeight ?? DEFAULT_SOFT_WEIGHTS.consecutiveForPracticalsWeight,
        spreadAcrossDaysWeight:
          dto.spreadAcrossDaysWeight ?? DEFAULT_SOFT_WEIGHTS.spreadAcrossDaysWeight,
      };

      // 2. Run solver
      const result = await this.solverService.solve(
        operatingDays,
        periods,
        rooms,
        teachingLoads,
        unavail.map((u) => ({
          teacherId: u.teacherId,
          dayOfWeek: u.dayOfWeek,
          periodId: u.periodId,
        })),
        weights,
        dto.timeoutMs ?? 8000,
      );

      // 3. Save to draft if requested and successful
      if (saveToDraft && result.slots.length > 0) {
        // Clear previous draft slots
        await tx.timetableSlot.deleteMany({
          where: { tenantId, timetableId: timetable.id },
        });

        // Insert new slots
        for (const s of result.slots) {
          await tx.timetableSlot.create({
            data: {
              tenantId,
              timetableId: timetable.id,
              dayOfWeek: s.dayOfWeek,
              periodId: s.periodId,
              sectionId: s.sectionId,
              teacherId: s.teacherId,
              roomId: s.roomId,
              subjectId: s.subjectId,
              subjectName: s.subjectName,
              isLab: s.isLab,
              slotGroup: s.slotGroup ?? null,
            },
          });
        }

        await tx.timetableAuditLog.create({
          data: {
            tenantId,
            timetableId: timetable.id,
            action: 'GENERATED_DRAFT',
            actorId: principal.userId,
            details: {
              success: result.success,
              slotsCount: result.slots.length,
              penaltyScore: result.validationReport.totalPenaltyScore,
              executionTimeMs: result.executionTimeMs,
            } as Prisma.InputJsonValue,
          },
        });
      }

      return result;
    });
  }

  // ==========================================================================
  // Manual Slot Edits & Instant Re-validation
  // ==========================================================================

  async addSlot(
    tenantId: string,
    timetableId: string,
    dto: AddTimetableSlotDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const timetable = await tx.timetable.findFirst({
        where: { tenantId, id: timetableId },
      });
      if (!timetable) {
        throw new NotFoundException(`Timetable '${timetableId}' not found`);
      }

      // Hard constraint checks
      const teacherConflict = await tx.timetableSlot.findFirst({
        where: {
          tenantId,
          timetableId,
          dayOfWeek: dto.dayOfWeek,
          periodId: dto.periodId,
          teacherId: dto.teacherId,
        },
      });
      if (teacherConflict) {
        throw new ConflictException(
          `Teacher '${dto.teacherId}' is already booked on ${dto.dayOfWeek} for period '${dto.periodId}'`,
        );
      }

      const roomConflict = await tx.timetableSlot.findFirst({
        where: {
          tenantId,
          timetableId,
          dayOfWeek: dto.dayOfWeek,
          periodId: dto.periodId,
          roomId: dto.roomId,
        },
      });
      if (roomConflict) {
        throw new ConflictException(
          `Room '${dto.roomId}' is already booked on ${dto.dayOfWeek} for period '${dto.periodId}'`,
        );
      }

      const sectionConflict = await tx.timetableSlot.findFirst({
        where: {
          tenantId,
          timetableId,
          dayOfWeek: dto.dayOfWeek,
          periodId: dto.periodId,
          sectionId: dto.sectionId,
        },
      });
      if (sectionConflict) {
        throw new ConflictException(
          `Section '${dto.sectionId}' is already booked on ${dto.dayOfWeek} for period '${dto.periodId}'`,
        );
      }

      // Check teacher availability
      const unavail = await tx.teacherAvailability.findFirst({
        where: {
          tenantId,
          teacherId: dto.teacherId,
          dayOfWeek: dto.dayOfWeek,
          isAvailable: false,
          OR: [{ periodId: null }, { periodId: dto.periodId }],
        },
      });
      if (unavail) {
        throw new BadRequestException(
          `Teacher '${dto.teacherId}' is marked unavailable on ${dto.dayOfWeek} for period '${dto.periodId}'`,
        );
      }

      let slot;
      try {
        slot = await tx.timetableSlot.create({
          data: {
            tenantId,
            timetableId,
            dayOfWeek: dto.dayOfWeek,
            periodId: dto.periodId,
            sectionId: dto.sectionId,
            teacherId: dto.teacherId,
            roomId: dto.roomId,
            subjectId: dto.subjectId,
            subjectName: dto.subjectName,
            isLab: dto.isLab ?? false,
            slotGroup: dto.slotGroup ?? null,
          },
        });
      } catch (err: unknown) {
        const pErr = err as { code?: string; message?: string };
        if (pErr?.code === 'P2002' || pErr?.message?.includes('uq_timetable_slot')) {
          throw new ConflictException(
            `Concurrent booking conflict: teacher, room, or section is already booked on ${dto.dayOfWeek} for period '${dto.periodId}'`,
          );
        }
        throw err;
      }

      await tx.timetableAuditLog.create({
        data: {
          tenantId,
          timetableId,
          action: 'SLOT_ADDED',
          actorId: principal.userId,
          details: {
            slotId: slot.id,
            day: dto.dayOfWeek,
            period: dto.periodId,
          } as Prisma.InputJsonValue,
        },
      });

      return slot;
    });
  }

  async updateSlot(
    tenantId: string,
    slotId: string,
    dto: UpdateTimetableSlotDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const slot = await tx.timetableSlot.findFirst({
        where: { tenantId, id: slotId },
      });
      if (!slot) {
        throw new NotFoundException(`Timetable slot '${slotId}' not found`);
      }

      const targetTeacherId = dto.teacherId ?? slot.teacherId;
      const targetRoomId = dto.roomId ?? slot.roomId;

      if (dto.teacherId && dto.teacherId !== slot.teacherId) {
        const teacherConflict = await tx.timetableSlot.findFirst({
          where: {
            tenantId,
            timetableId: slot.timetableId,
            dayOfWeek: slot.dayOfWeek,
            periodId: slot.periodId,
            teacherId: targetTeacherId,
            id: { not: slotId },
          },
        });
        if (teacherConflict) {
          throw new ConflictException(
            `Teacher '${targetTeacherId}' is already booked on ${slot.dayOfWeek} for period '${slot.periodId}'`,
          );
        }
      }

      if (dto.roomId && dto.roomId !== slot.roomId) {
        const roomConflict = await tx.timetableSlot.findFirst({
          where: {
            tenantId,
            timetableId: slot.timetableId,
            dayOfWeek: slot.dayOfWeek,
            periodId: slot.periodId,
            roomId: targetRoomId,
            id: { not: slotId },
          },
        });
        if (roomConflict) {
          throw new ConflictException(
            `Room '${targetRoomId}' is already booked on ${slot.dayOfWeek} for period '${slot.periodId}'`,
          );
        }
      }

      let updated;
      try {
        updated = await tx.timetableSlot.update({
          where: { tenantId_id: { tenantId, id: slotId } },
          data: {
            teacherId: targetTeacherId,
            roomId: targetRoomId,
            subjectId: dto.subjectId ?? slot.subjectId,
            subjectName: dto.subjectName ?? slot.subjectName,
            isLab: dto.isLab ?? slot.isLab,
          },
        });
      } catch (err: unknown) {
        const pErr = err as { code?: string; message?: string };
        if (pErr?.code === 'P2002' || pErr?.message?.includes('uq_timetable_slot')) {
          throw new ConflictException(
            `Concurrent booking conflict: teacher or room is already booked on ${slot.dayOfWeek} for period '${slot.periodId}'`,
          );
        }
        throw err;
      }

      await tx.timetableAuditLog.create({
        data: {
          tenantId,
          timetableId: slot.timetableId,
          action: 'SLOT_UPDATED',
          actorId: principal.userId,
          details: { slotId, changes: dto } as unknown as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }

  async deleteSlot(tenantId: string, slotId: string, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const slot = await tx.timetableSlot.findFirst({
        where: { tenantId, id: slotId },
      });
      if (!slot) {
        throw new NotFoundException(`Timetable slot '${slotId}' not found`);
      }

      await tx.timetableSlot.delete({
        where: { tenantId_id: { tenantId, id: slotId } },
      });

      await tx.timetableAuditLog.create({
        data: {
          tenantId,
          timetableId: slot.timetableId,
          action: 'SLOT_DELETED',
          actorId: principal.userId,
          details: { slotId } as Prisma.InputJsonValue,
        },
      });

      return { success: true };
    });
  }

  // ==========================================================================
  // Publish Routine & Versioning
  // ==========================================================================

  async publishTimetable(
    tenantId: string,
    timetableId: string,
    dto: PublishTimetableDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const timetable = await tx.timetable.findFirst({
        where: { tenantId, id: timetableId },
        include: {
          slots: true,
          shift: { include: { periods: true } },
        },
      });
      if (!timetable) {
        throw new NotFoundException(`Timetable '${timetableId}' not found`);
      }

      if (timetable.slots.length === 0) {
        throw new BadRequestException('Cannot publish an empty timetable with no slots');
      }

      // Archive any previously published timetable for same academicYear and shift
      await tx.timetable.updateMany({
        where: {
          tenantId,
          academicYearId: timetable.academicYearId,
          shiftId: timetable.shiftId,
          status: 'PUBLISHED',
          id: { not: timetable.id },
        },
        data: {
          status: 'ARCHIVED',
        },
      });

      // Update current timetable to PUBLISHED
      const published = await tx.timetable.update({
        where: { tenantId_id: { tenantId, id: timetable.id } },
        data: {
          status: 'PUBLISHED',
          publishedAt: new Date(),
          publishedById: principal.userId,
          changeSummary: dto.changeSummary ?? 'Initial routine publication',
        },
      });

      await tx.timetableAuditLog.create({
        data: {
          tenantId,
          timetableId: timetable.id,
          action: 'PUBLISHED',
          actorId: principal.userId,
          details: {
            slotsCount: timetable.slots.length,
            versionNumber: timetable.versionNumber,
            changeSummary: dto.changeSummary,
          } as Prisma.InputJsonValue,
        },
      });

      return published;
    });
  }

  // ==========================================================================
  // Scoped Routine Views (Authorization & IDOR Protection)
  // ==========================================================================

  async getTeacherRoutine(tenantId: string, teacherId: string, principal: AuthenticatedPrincipal) {
    const role = (principal.role ?? '').toUpperCase();

    // IDOR Protection: Teachers can only view their own schedule
    if (role === 'TEACHER') {
      let authorizedTeacherId = principal.userId;
      if (this.teachersService) {
        const teacher = await this.teachersService.getTeacherByUserId(tenantId, principal.userId);
        if (teacher) authorizedTeacherId = teacher.id;
      }
      if (teacherId !== authorizedTeacherId && teacherId !== principal.userId) {
        throw new ForbiddenException(
          'Teachers are only authorized to view their own teaching routine',
        );
      }
    }

    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.timetableSlot.findMany({
        where: {
          tenantId,
          teacherId,
          timetable: { status: 'PUBLISHED' },
        },
        include: {
          period: true,
          room: true,
        },
        orderBy: [{ dayOfWeek: 'asc' }, { period: { periodNumber: 'asc' } }],
      });
    });
  }

  async getSectionRoutine(tenantId: string, sectionId: string, _principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.timetableSlot.findMany({
        where: {
          tenantId,
          sectionId,
          timetable: { status: 'PUBLISHED' },
        },
        include: {
          period: true,
          room: true,
        },
        orderBy: [{ dayOfWeek: 'asc' }, { period: { periodNumber: 'asc' } }],
      });
    });
  }
}
