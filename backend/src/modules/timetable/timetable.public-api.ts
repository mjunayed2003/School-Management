import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService, type TenantTx } from '../../core/database/tenant-db.service.js';
import type { DayOfWeek, RoomType } from './timetable.types.js';

export interface TimetablePublicApi {
  isTeacherFree(
    tenantId: string,
    teacherId: string,
    dayOfWeek: DayOfWeek,
    periodId: string,
    date?: string,
  ): Promise<boolean>;

  isRoomFree(
    tenantId: string,
    roomId: string,
    dayOfWeek: DayOfWeek,
    periodId: string,
    date?: string,
  ): Promise<boolean>;

  getFreeRoomsForPeriod(
    tenantId: string,
    dayOfWeek: DayOfWeek,
    periodId: string,
    minCapacity?: number,
    roomType?: RoomType,
  ): Promise<{ id: string; name: string; code: string; capacity: number; roomType: string }[]>;
}

@Injectable()
export class TimetablePublicServiceImpl implements TimetablePublicApi {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async isTeacherFree(
    tenantId: string,
    teacherId: string,
    dayOfWeek: DayOfWeek,
    periodId: string,
    date?: string,
  ): Promise<boolean> {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      // 1. Check regular timetable slot
      const slot = await tx.timetableSlot.findFirst({
        where: {
          tenantId,
          teacherId,
          dayOfWeek,
          periodId,
          timetable: { status: 'PUBLISHED' },
        },
      });
      if (slot) return false;

      // 2. Check substitute assignment if date is specified
      if (date) {
        const sub = await tx.substituteTeacherAssignment.findFirst({
          where: {
            tenantId,
            substituteTeacherId: teacherId,
            periodId,
            date: new Date(date),
            status: 'ASSIGNED',
          },
        });
        if (sub) return false;
      }

      // 3. Check teacher availability
      const unavail = await tx.teacherAvailability.findFirst({
        where: {
          tenantId,
          teacherId,
          dayOfWeek,
          isAvailable: false,
          OR: [{ periodId: null }, { periodId }],
        },
      });
      if (unavail) return false;

      return true;
    });
  }

  async isRoomFree(
    tenantId: string,
    roomId: string,
    dayOfWeek: DayOfWeek,
    periodId: string,
    _date?: string,
  ): Promise<boolean> {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const slot = await tx.timetableSlot.findFirst({
        where: {
          tenantId,
          roomId,
          dayOfWeek,
          periodId,
          timetable: { status: 'PUBLISHED' },
        },
      });
      return !slot;
    });
  }

  async getFreeRoomsForPeriod(
    tenantId: string,
    dayOfWeek: DayOfWeek,
    periodId: string,
    minCapacity?: number,
    roomType?: RoomType,
  ) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      // Get all active rooms matching capacity & type
      const rooms = await tx.timetableRoom.findMany({
        where: {
          tenantId,
          isActive: true,
          ...(minCapacity ? { capacity: { gte: minCapacity } } : {}),
          ...(roomType ? { roomType } : {}),
        },
      });

      // Find busy room IDs
      const busySlots = await tx.timetableSlot.findMany({
        where: {
          tenantId,
          dayOfWeek,
          periodId,
          timetable: { status: 'PUBLISHED' },
        },
        select: { roomId: true },
      });
      const busyRoomIds = new Set(busySlots.map((s) => s.roomId));

      return rooms
        .filter((r) => !busyRoomIds.has(r.id))
        .map((r) => ({
          id: r.id,
          name: r.name,
          code: r.code,
          capacity: r.capacity,
          roomType: r.roomType,
        }));
    });
  }
}
