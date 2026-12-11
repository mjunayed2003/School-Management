import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import type { CreateRoomDto } from '../dto/room.dto.js';
import type { CreatePeriodDto, CreateShiftDto } from '../dto/shift.dto.js';

@Injectable()
export class RoomShiftService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  // ==========================================================================
  // Rooms
  // ==========================================================================

  async createRoom(tenantId: string, dto: CreateRoomDto) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const existing = await tx.timetableRoom.findFirst({
        where: { tenantId, code: dto.code },
      });
      if (existing) {
        throw new ConflictException(`Room code '${dto.code}' already exists`);
      }

      return tx.timetableRoom.create({
        data: {
          tenantId,
          name: dto.name,
          code: dto.code,
          capacity: dto.capacity,
          roomType: dto.roomType ?? 'CLASSROOM',
          building: dto.building ?? null,
          floor: dto.floor ?? null,
          isActive: true,
        },
      });
    });
  }

  async listRooms(tenantId: string, roomType?: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.timetableRoom.findMany({
        where: {
          tenantId,
          isActive: true,
          ...(roomType ? { roomType } : {}),
        },
        orderBy: { code: 'asc' },
      });
    });
  }

  async getRoomById(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const room = await tx.timetableRoom.findFirst({
        where: { tenantId, id },
      });
      if (!room) {
        throw new NotFoundException(`Room '${id}' not found`);
      }
      return room;
    });
  }

  // ==========================================================================
  // Shifts & Periods
  // ==========================================================================

  async createShift(tenantId: string, dto: CreateShiftDto) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const existing = await tx.timetableShift.findFirst({
        where: { tenantId, name: dto.name },
      });
      if (existing) {
        throw new ConflictException(`Shift '${dto.name}' already exists`);
      }

      return tx.timetableShift.create({
        data: {
          tenantId,
          name: dto.name,
          startTime: dto.startTime,
          endTime: dto.endTime,
          operatingDays: dto.operatingDays as unknown as Prisma.InputJsonValue,
          isActive: true,
        },
      });
    });
  }

  async listShifts(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.timetableShift.findMany({
        where: { tenantId, isActive: true },
        include: {
          periods: {
            orderBy: { periodNumber: 'asc' },
          },
        },
        orderBy: { name: 'asc' },
      });
    });
  }

  async addPeriod(tenantId: string, shiftId: string, dto: CreatePeriodDto) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const shift = await tx.timetableShift.findFirst({
        where: { tenantId, id: shiftId },
      });
      if (!shift) {
        throw new NotFoundException(`Shift '${shiftId}' not found`);
      }

      const existingPeriod = await tx.timetablePeriod.findFirst({
        where: { tenantId, shiftId, periodNumber: dto.periodNumber },
      });
      if (existingPeriod) {
        throw new ConflictException(
          `Period number ${dto.periodNumber} already exists in shift '${shift.name}'`,
        );
      }

      return tx.timetablePeriod.create({
        data: {
          tenantId,
          shiftId,
          periodNumber: dto.periodNumber,
          name: dto.name,
          startTime: dto.startTime,
          endTime: dto.endTime,
          isBreak: dto.isBreak ?? false,
        },
      });
    });
  }

  async listPeriods(tenantId: string, shiftId: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.timetablePeriod.findMany({
        where: { tenantId, shiftId },
        orderBy: { periodNumber: 'asc' },
      });
    });
  }

  async deleteRoom(tenantId: string, roomId: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const room = await tx.timetableRoom.findFirst({ where: { tenantId, id: roomId } });
      if (!room) throw new NotFoundException(`Room '${roomId}' not found`);
      const usedCount = await tx.timetableSlot.count({ where: { tenantId, roomId } });
      if (usedCount > 0) {
        throw new BadRequestException(
          'Cannot delete room that is assigned to existing routine slots',
        );
      }
      await tx.timetableRoom.delete({ where: { tenantId_id: { tenantId, id: roomId } } });
      return { success: true };
    });
  }

  async deleteShift(tenantId: string, shiftId: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const shift = await tx.timetableShift.findFirst({ where: { tenantId, id: shiftId } });
      if (!shift) throw new NotFoundException(`Shift '${shiftId}' not found`);
      const ttCount = await tx.timetable.count({ where: { tenantId, shiftId } });
      if (ttCount > 0) {
        throw new BadRequestException('Cannot delete shift that is used by existing timetables');
      }
      await tx.timetableShift.delete({ where: { tenantId_id: { tenantId, id: shiftId } } });
      return { success: true };
    });
  }

  async deletePeriod(tenantId: string, periodId: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const period = await tx.timetablePeriod.findFirst({ where: { tenantId, id: periodId } });
      if (!period) throw new NotFoundException(`Period '${periodId}' not found`);
      const slotCount = await tx.timetableSlot.count({ where: { tenantId, periodId } });
      if (slotCount > 0) {
        throw new BadRequestException(
          'Cannot delete period that is assigned to existing routine slots',
        );
      }
      await tx.timetablePeriod.delete({ where: { tenantId_id: { tenantId, id: periodId } } });
      return { success: true };
    });
  }
}
