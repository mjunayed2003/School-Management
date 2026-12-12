import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { RoomBookingStatus, type Prisma } from '@prisma/client';
import type {
  CreateRoomBookingDto,
  ReviewRoomBookingDto,
  BookingCalendarQueryDto,
} from '../dto/booking.dto.js';
import type { RoomBookingDetail } from '../assets.types.js';

@Injectable()
export class FacilityBookingService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Books a room/facility with strict overlap prevention.
   * Enforced both at application layer and by PostgreSQL GiST exclusion constraint under concurrency.
   */
  async createBooking(
    tenantId: string,
    dto: CreateRoomBookingDto,
    principal: AuthenticatedPrincipal,
    isApprovalRequired = false,
  ): Promise<RoomBookingDetail> {
    const startTime = new Date(dto.startTime);
    const endTime = new Date(dto.endTime);

    if (isNaN(startTime.getTime()) || isNaN(endTime.getTime())) {
      throw new BadRequestException('Invalid start or end time format');
    }

    if (endTime <= startTime) {
      throw new BadRequestException('Booking endTime must be strictly after startTime');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify room exists
      const room = await tx.timetableRoom.findFirst({
        where: { tenantId, id: dto.roomId, isActive: true },
      });
      if (!room) {
        throw new NotFoundException('Facility room not found or is inactive');
      }

      // 2. Conflict detection: Check for existing overlapping bookings
      const conflictingBooking = await tx.facilityRoomBooking.findFirst({
        where: {
          tenantId,
          roomId: room.id,
          status: { in: [RoomBookingStatus.PENDING, RoomBookingStatus.APPROVED] },
          startTime: { lt: endTime },
          endTime: { gt: startTime },
        },
      });

      if (conflictingBooking) {
        throw new BadRequestException(
          `Room '${room.name}' is already booked from ${conflictingBooking.startTime.toISOString()} to ${conflictingBooking.endTime.toISOString()}`,
        );
      }

      // Generate reference
      const count = await tx.facilityRoomBooking.count({ where: { tenantId } });
      const bookingReference = `BKG-${new Date().getFullYear()}-${String(count + 1).padStart(5, '0')}`;

      const initialStatus = isApprovalRequired
        ? RoomBookingStatus.PENDING
        : RoomBookingStatus.APPROVED;

      let booking;
      try {
        booking = await tx.facilityRoomBooking.create({
          data: {
            tenantId,
            roomId: room.id,
            bookingReference,
            bookedById: principal.userId,
            purpose: dto.purpose,
            startTime,
            endTime,
            status: initialStatus,
            isApprovalRequired,
            attendeesCount: dto.attendeesCount,
          },
          include: { room: true },
        });
      } catch (err: unknown) {
        const errObj = err as { message?: string; code?: string };
        if (
          errObj.message?.includes('exclude_facility_room_booking_overlap') ||
          errObj.code === 'P2002' ||
          errObj.code === '23P01'
        ) {
          throw new BadRequestException(
            `Room '${room.name}' is already booked during this time range (concurrency overlap detected)`,
          );
        }
        throw err;
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'FACILITY_ROOM_BOOKED',
        entityType: 'FacilityRoomBooking',
        entityId: booking.id,
        newValues: {
          bookingReference,
          roomName: room.name,
          startTime: dto.startTime,
          endTime: dto.endTime,
          status: initialStatus,
        },
      });

      return this.mapBooking(booking);
    });
  }

  async reviewBooking(
    tenantId: string,
    bookingId: string,
    dto: ReviewRoomBookingDto,
    principal: AuthenticatedPrincipal,
  ): Promise<RoomBookingDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const booking = await tx.facilityRoomBooking.findFirst({
        where: { tenantId, id: bookingId },
        include: { room: true },
      });
      if (!booking) throw new NotFoundException('Booking not found');

      if (booking.status !== RoomBookingStatus.PENDING) {
        throw new BadRequestException(`Booking is already ${booking.status}`);
      }

      const updated = await tx.facilityRoomBooking.update({
        where: { tenantId_id: { tenantId, id: booking.id } },
        data: {
          status: dto.status as RoomBookingStatus,
          approvedById: dto.status === 'APPROVED' ? principal.userId : null,
          rejectionReason: dto.rejectionReason,
        },
        include: { room: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'FACILITY_BOOKING_REVIEWED',
        entityType: 'FacilityRoomBooking',
        entityId: booking.id,
        oldValues: { status: booking.status },
        newValues: { status: dto.status, approvedById: principal.userId },
      });

      return this.mapBooking(updated);
    });
  }

  async getCalendarView(
    tenantId: string,
    query: BookingCalendarQueryDto,
  ): Promise<RoomBookingDetail[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const statusFilter =
        query.status === 'ALL'
          ? undefined
          : query.status
            ? (query.status as RoomBookingStatus)
            : { in: [RoomBookingStatus.PENDING, RoomBookingStatus.APPROVED] };

      const where: Record<string, unknown> = {
        tenantId,
        ...(statusFilter !== undefined ? { status: statusFilter } : {}),
      };

      if (query.roomId) where.roomId = query.roomId;
      if (query.startDate || query.endDate) {
        where.startTime = {
          ...(query.startDate ? { gte: new Date(query.startDate) } : {}),
        };
        where.endTime = {
          ...(query.endDate ? { lte: new Date(query.endDate) } : {}),
        };
      }

      const items = await tx.facilityRoomBooking.findMany({
        where,
        include: { room: true },
        orderBy: { startTime: 'asc' },
      });

      return items.map(this.mapBooking);
    });
  }

  private mapBooking(
    b: Prisma.FacilityRoomBookingGetPayload<{ include: { room: true } }>,
  ): RoomBookingDetail {
    return {
      id: b.id,
      tenantId: b.tenantId,
      roomId: b.roomId,
      roomName: b.room?.name,
      bookingReference: b.bookingReference,
      bookedById: b.bookedById,
      purpose: b.purpose,
      startTime: b.startTime.toISOString(),
      endTime: b.endTime.toISOString(),
      status: b.status,
      isApprovalRequired: b.isApprovalRequired,
      approvedById: b.approvedById,
      rejectionReason: b.rejectionReason,
      attendeesCount: b.attendeesCount,
      createdAt: b.createdAt.toISOString(),
    };
  }
}
