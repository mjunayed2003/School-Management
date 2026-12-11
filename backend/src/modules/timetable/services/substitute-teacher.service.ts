import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import type { AvailableSubstituteResult, DayOfWeek } from '../timetable.types.js';
import type { AssignSubstituteDto, SuggestSubstitutesDto } from '../dto/substitute.dto.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { TeachersPublicService } from '../../teachers/teachers.public-api.js';
import type { NotificationsPublicService } from '../../notifications/notifications.public-api.js';

const DAYS_OF_WEEK: DayOfWeek[] = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

@Injectable()
export class SubstituteTeacherService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Optional()
    @Inject('TeachersPublicService')
    private readonly teachersService?: TeachersPublicService,
    @Optional()
    @Inject('NotificationsPublicService')
    private readonly notificationsService?: NotificationsPublicService,
  ) {}

  private getDayOfWeekFromDate(dateStr: string): DayOfWeek {
    const d = new Date(dateStr);
    const dayIndex = d.getDay(); // 0 is Sunday, 1 is Monday...
    return DAYS_OF_WEEK[dayIndex]!;
  }

  async findAvailableSubstitutes(
    tenantId: string,
    dto: SuggestSubstitutesDto,
  ): Promise<AvailableSubstituteResult[]> {
    const dayOfWeek = this.getDayOfWeekFromDate(dto.date);
    const dateObj = new Date(dto.date);

    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      // 1. Get all teaching loads to know who is a teacher and what subjects they teach
      const allLoads = await tx.teachingLoad.findMany({
        where: { tenantId },
      });
      const allTeacherIds = Array.from(new Set(allLoads.map((l) => l.teacherId)));

      // 2. Find teachers already scheduled in a published timetable on that dayOfWeek and periodId
      const busySlots = await tx.timetableSlot.findMany({
        where: {
          tenantId,
          dayOfWeek,
          periodId: dto.periodId,
          timetable: { status: 'PUBLISHED' },
        },
        select: { teacherId: true },
      });
      const busyTeacherIds = new Set(busySlots.map((s) => s.teacherId));

      // 3. Find teachers already assigned as substitutes on that date and periodId
      const busySubstitutes = await tx.substituteTeacherAssignment.findMany({
        where: {
          tenantId,
          date: dateObj,
          periodId: dto.periodId,
          status: 'ASSIGNED',
        },
        select: { substituteTeacherId: true },
      });
      for (const b of busySubstitutes) {
        busyTeacherIds.add(b.substituteTeacherId);
      }

      // 4. Find teachers marked unavailable in teacherAvailability
      const unavail = await tx.teacherAvailability.findMany({
        where: {
          tenantId,
          dayOfWeek,
          isAvailable: false,
          OR: [{ periodId: null }, { periodId: dto.periodId }],
        },
        select: { teacherId: true },
      });
      for (const u of unavail) {
        busyTeacherIds.add(u.teacherId);
      }

      // 5. Filter available teachers
      const availableTeacherIds = allTeacherIds.filter((id) => !busyTeacherIds.has(id));

      const results: AvailableSubstituteResult[] = [];

      for (const tId of availableTeacherIds) {
        let nameEn = 'Teacher';
        let nameBn = 'শিক্ষক';
        let designation = 'Instructor';
        let phone = '';

        if (this.teachersService) {
          const t = await this.teachersService.getTeacherById(tenantId, tId);
          if (t) {
            nameEn = t.nameEn;
            nameBn = t.nameBn;
            designation = t.designation;
            phone = t.phone;
          }
        }

        const isSameSubject = dto.subjectId
          ? allLoads.some((l) => l.teacherId === tId && l.subjectId === dto.subjectId)
          : false;

        results.push({
          teacherId: tId,
          nameEn,
          nameBn,
          designation,
          phone,
          isSameSubject,
        });
      }

      // Sort: teachers of the same subject first, then alphabetical
      results.sort((a, b) => {
        if (a.isSameSubject !== b.isSameSubject) return a.isSameSubject ? -1 : 1;
        return a.nameEn.localeCompare(b.nameEn);
      });

      return results;
    });
  }

  async assignSubstituteTeacher(
    tenantId: string,
    dto: AssignSubstituteDto,
    principal: AuthenticatedPrincipal,
  ) {
    const dateObj = new Date(dto.date);
    const dayOfWeek = this.getDayOfWeekFromDate(dto.date);

    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      // 1. Fetch timetable slot
      const slot = await tx.timetableSlot.findFirst({
        where: { tenantId, id: dto.timetableSlotId },
        include: {
          period: true,
          room: true,
        },
      });

      if (!slot) {
        throw new NotFoundException(`Timetable slot '${dto.timetableSlotId}' not found`);
      }

      // 2. Check if substitute teacher is already assigned or busy in regular timetable
      const isRegularlyBusy = await tx.timetableSlot.findFirst({
        where: {
          tenantId,
          dayOfWeek,
          periodId: slot.periodId,
          teacherId: dto.substituteTeacherId,
          timetable: { status: 'PUBLISHED' },
        },
      });
      if (isRegularlyBusy) {
        throw new ConflictException(
          `Selected substitute teacher is already teaching another class during period '${slot.period.name}' on ${dayOfWeek}`,
        );
      }

      const isSubBusy = await tx.substituteTeacherAssignment.findFirst({
        where: {
          tenantId,
          date: dateObj,
          periodId: slot.periodId,
          substituteTeacherId: dto.substituteTeacherId,
          status: 'ASSIGNED',
        },
      });
      if (isSubBusy) {
        throw new ConflictException(
          `Selected substitute teacher is already assigned as a substitute during period '${slot.period.name}' on ${dto.date}`,
        );
      }

      // Check teacher availability rule
      const isUnavailable = await tx.teacherAvailability.findFirst({
        where: {
          tenantId,
          teacherId: dto.substituteTeacherId,
          dayOfWeek,
          isAvailable: false,
          OR: [{ periodId: null }, { periodId: slot.periodId }],
        },
      });
      if (isUnavailable) {
        throw new BadRequestException(
          `Selected substitute teacher is marked unavailable during period '${slot.period.name}' on ${dayOfWeek}`,
        );
      }

      // 3. Create SubstituteTeacherAssignment
      const assignment = await tx.substituteTeacherAssignment.create({
        data: {
          tenantId,
          timetableSlotId: slot.id,
          date: dateObj,
          periodId: slot.periodId,
          sectionId: slot.sectionId,
          roomId: slot.roomId,
          originalTeacherId: slot.teacherId,
          substituteTeacherId: dto.substituteTeacherId,
          reason: dto.reason,
          status: 'ASSIGNED',
          assignedById: principal.userId,
        },
      });

      // 4. Audit Log
      await tx.timetableAuditLog.create({
        data: {
          tenantId,
          timetableId: slot.timetableId,
          action: 'SUBSTITUTE_ASSIGNED',
          actorId: principal.userId,
          details: {
            assignmentId: assignment.id,
            slotId: slot.id,
            date: dto.date,
            period: slot.period.name,
            originalTeacherId: slot.teacherId,
            substituteTeacherId: dto.substituteTeacherId,
            reason: dto.reason,
          } as Prisma.InputJsonValue,
        },
      });

      // 5. Notify substitute teacher via notifications module
      if (this.notificationsService && this.teachersService) {
        try {
          const subTeacher = await this.teachersService.getTeacherById(
            tenantId,
            dto.substituteTeacherId,
          );
          if (subTeacher && subTeacher.phone) {
            await this.notificationsService.sendSms(tenantId, {
              recipient: subTeacher.phone,
              message: `You have been assigned as a substitute teacher for ${slot.subjectName} on ${dto.date} (${slot.period.name}) in room ${slot.room.name}.`,
            });
            await tx.substituteTeacherAssignment.update({
              where: { tenantId_id: { tenantId, id: assignment.id } },
              data: { notifiedAt: new Date() },
            });
          }
        } catch {
          // Notification delivery failure does not roll back assignment
        }
      }

      return assignment;
    });
  }

  async listSubstitutes(tenantId: string, date?: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const where: Prisma.SubstituteTeacherAssignmentWhereInput = {
        tenantId,
        ...(date ? { date: new Date(date) } : {}),
      };

      const rows = await tx.substituteTeacherAssignment.findMany({
        where,
        take: 100,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        include: {
          period: {
            select: { id: true, periodNumber: true, name: true, startTime: true, endTime: true },
          },
          slot: { select: { id: true, dayOfWeek: true, subjectName: true } },
        },
      });

      const teacherIds = Array.from(
        new Set(rows.flatMap((r) => [r.originalTeacherId, r.substituteTeacherId])),
      );
      const sectionIds = Array.from(new Set(rows.map((r) => r.sectionId)));

      const txAny = tx as unknown as {
        teacher?: {
          findMany: (
            q: unknown,
          ) => Promise<Array<{ id: string; nameEn: string; nameBn: string | null }>>;
        };
        section?: {
          findMany: (q: unknown) => Promise<Array<{ id: string; name: string }>>;
        };
      };

      const [teachers, sections] = await Promise.all([
        teacherIds.length > 0 && typeof txAny.teacher?.findMany === 'function'
          ? txAny.teacher.findMany({
              where: { tenantId, id: { in: teacherIds } },
              select: { id: true, nameEn: true, nameBn: true },
            })
          : Promise.resolve([]),
        sectionIds.length > 0 && typeof txAny.section?.findMany === 'function'
          ? txAny.section.findMany({
              where: { tenantId, id: { in: sectionIds } },
              select: { id: true, name: true },
            })
          : Promise.resolve([]),
      ]);

      const teacherMap = new Map(teachers.map((t) => [t.id, t]));
      const sectionMap = new Map(sections.map((s) => [s.id, s]));

      return rows.map((r) => ({
        ...r,
        originalTeacher: teacherMap.get(r.originalTeacherId) ?? null,
        substituteTeacher: teacherMap.get(r.substituteTeacherId) ?? null,
        section: sectionMap.get(r.sectionId) ?? null,
      }));
    });
  }

  async cancelSubstitute(tenantId: string, id: string, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const existing = await tx.substituteTeacherAssignment.findFirst({
        where: { tenantId, id },
        include: { slot: { select: { timetableId: true } } },
      });
      if (!existing) {
        throw new NotFoundException(`Substitute assignment '${id}' not found`);
      }

      const updated = await tx.substituteTeacherAssignment.update({
        where: { tenantId_id: { tenantId, id } },
        data: { status: 'CANCELLED' },
      });

      await tx.timetableAuditLog.create({
        data: {
          tenantId,
          timetableId: existing.slot.timetableId,
          action: 'SUBSTITUTE_CANCELLED',
          actorId: principal.userId,
          details: { assignmentId: id } as Prisma.InputJsonValue,
        },
      });

      return updated;
    });
  }
}
