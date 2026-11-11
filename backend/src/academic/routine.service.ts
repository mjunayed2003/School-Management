import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type {
  CreateRoutineDto,
  CheckRoutineConflictDto,
} from './schemas/routine.schema.js';
import { DAYS_OF_WEEK } from './schemas/routine.schema.js';

@Injectable()
export class RoutineService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================
  // Conflict Detection Engine (Red Alert)
  // ==========================================
  async checkConflicts(schoolId: string, dto: CheckRoutineConflictDto) {
    const existingRoutines = await this.prisma.raw.classRoutine.findMany({
      where: {
        schoolId,
        sessionId: dto.sessionId,
        dayOfWeek: dto.dayOfWeek,
        id: dto.excludeRoutineId ? { not: dto.excludeRoutineId } : undefined,
      },
      include: {
        class: { select: { name: true } },
        section: { select: { name: true } },
        subject: { select: { name: true } },
        teacher: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    const isOverlapping = (
      startA: string,
      endA: string,
      startB: string,
      endB: string,
    ) => startA < endB && endA > startB;

    for (const r of existingRoutines) {
      if (isOverlapping(r.startTime, r.endTime, dto.startTime, dto.endTime)) {
        // 1. Teacher Conflict check
        if (r.teacherId === dto.teacherId) {
          return {
            hasConflict: true,
            conflictType: 'TEACHER_CONFLICT',
            message: `⚠️ RED ALERT: Teacher ${r.teacher.firstName} ${r.teacher.lastName} is already scheduled for ${r.class.name} (${r.section.name}) - ${r.subject.name} from ${r.startTime} to ${r.endTime}`,
            conflictingRoutine: r,
          };
        }

        // 2. Room Conflict check
        if (dto.roomNo && r.roomNo && dto.roomNo.trim().toLowerCase() === r.roomNo.trim().toLowerCase()) {
          return {
            hasConflict: true,
            conflictType: 'ROOM_CONFLICT',
            message: `⚠️ RED ALERT: Room ${dto.roomNo} is already occupied by ${r.class.name} (${r.section.name}) from ${r.startTime} to ${r.endTime}`,
            conflictingRoutine: r,
          };
        }
      }
    }

    return { hasConflict: false, conflictType: null, message: 'No conflicts detected' };
  }

  // ==========================================
  // Create / Update Routine Item
  // ==========================================
  async createRoutineItem(schoolId: string, dto: CreateRoutineDto) {
    if (dto.startTime >= dto.endTime) {
      throw new ConflictException('Class start time must be earlier than end time');
    }

    // Check for Section overlapping routine (same section cannot have two classes simultaneously)
    const sectionRoutines = await this.prisma.raw.classRoutine.findMany({
      where: {
        schoolId,
        sessionId: dto.sessionId,
        sectionId: dto.sectionId,
        dayOfWeek: dto.dayOfWeek,
      },
      include: {
        subject: true,
      },
    });

    for (const r of sectionRoutines) {
      if (dto.startTime < r.endTime && dto.endTime > r.startTime) {
        throw new ConflictException(
          `Section already has ${r.subject.name} scheduled from ${r.startTime} to ${r.endTime}`,
        );
      }
    }

    // Check Teacher & Room conflicts
    const conflictResult = await this.checkConflicts(schoolId, {
      sessionId: dto.sessionId,
      teacherId: dto.teacherId,
      dayOfWeek: dto.dayOfWeek,
      startTime: dto.startTime,
      endTime: dto.endTime,
      roomNo: dto.roomNo,
    });

    if (conflictResult.hasConflict) {
      throw new ConflictException(conflictResult.message);
    }

    return this.prisma.raw.classRoutine.create({
      data: {
        schoolId,
        sessionId: dto.sessionId,
        classId: dto.classId,
        sectionId: dto.sectionId,
        subjectId: dto.subjectId,
        teacherId: dto.teacherId,
        dayOfWeek: dto.dayOfWeek,
        startTime: dto.startTime,
        endTime: dto.endTime,
        roomNo: dto.roomNo,
      },
      include: {
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true, code: true } },
        teacher: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async deleteRoutineItem(schoolId: string, id: string) {
    const routine = await this.prisma.raw.classRoutine.findFirst({
      where: { id, schoolId },
    });
    if (!routine) throw new NotFoundException('Routine item not found');

    await this.prisma.raw.classRoutine.delete({ where: { id } });
    return { success: true, message: 'Routine item deleted' };
  }

  // ==========================================
  // Grid Matrix Builder (Class & Section Timetable)
  // ==========================================
  async getSectionRoutineGrid(
    schoolId: string,
    sessionId: string,
    classId: string,
    sectionId: string,
  ) {
    const routines = await this.prisma.raw.classRoutine.findMany({
      where: {
        schoolId,
        sessionId,
        classId,
        sectionId,
      },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      include: {
        subject: { select: { id: true, name: true, code: true } },
        teacher: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    const grid: Record<string, any[]> = {};
    for (const day of DAYS_OF_WEEK) {
      grid[day] = [];
    }

    for (const r of routines) {
      if (grid[r.dayOfWeek]) {
        grid[r.dayOfWeek].push({
          id: r.id,
          startTime: r.startTime,
          endTime: r.endTime,
          roomNo: r.roomNo,
          subject: r.subject,
          teacher: r.teacher,
        });
      }
    }

    return {
      sessionId,
      classId,
      sectionId,
      schedule: grid,
    };
  }

  // ==========================================
  // Teacher Personal Schedule
  // ==========================================
  async getTeacherSchedule(
    schoolId: string,
    sessionId: string,
    teacherId: string,
  ) {
    const routines = await this.prisma.raw.classRoutine.findMany({
      where: {
        schoolId,
        sessionId,
        teacherId,
      },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      include: {
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true, code: true } },
      },
    });

    const schedule: Record<string, any[]> = {};
    for (const day of DAYS_OF_WEEK) {
      schedule[day] = [];
    }

    for (const r of routines) {
      if (schedule[r.dayOfWeek]) {
        schedule[r.dayOfWeek].push({
          id: r.id,
          startTime: r.startTime,
          endTime: r.endTime,
          roomNo: r.roomNo,
          class: r.class,
          section: r.section,
          subject: r.subject,
        });
      }
    }

    return {
      teacherId,
      sessionId,
      totalClassesPerWeek: routines.length,
      schedule,
    };
  }
}

