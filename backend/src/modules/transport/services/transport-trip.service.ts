import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma, TransportTripStatus } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { CreateTripDto, RecordAttendanceDto } from '../dto/trip.dto.js';
import type { NotificationsPublicService } from '../../notifications/notifications.public-api.js';

@Injectable()
export class TransportTripService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Optional()
    @Inject('NotificationsPublicService')
    private readonly notificationsService?: NotificationsPublicService,
  ) {}

  async createTrip(tenantId: string, dto: CreateTripDto, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      // Validate route
      const route = await tx.transportRoute.findUnique({
        where: { tenantId_id: { tenantId, id: dto.routeId } },
      });
      if (!route) {
        throw new NotFoundException('Route not found');
      }

      // Validate vehicle
      const vehicle = await tx.transportVehicle.findUnique({
        where: { tenantId_id: { tenantId, id: dto.vehicleId } },
      });
      if (!vehicle) {
        throw new NotFoundException('Vehicle not found');
      }
      if (vehicle.status !== 'ACTIVE') {
        throw new BadRequestException(`Vehicle is not active (status: ${vehicle.status})`);
      }

      // Validate driver
      const driver = await tx.transportStaff.findUnique({
        where: { tenantId_id: { tenantId, id: dto.driverId } },
      });
      if (!driver || driver.type !== 'DRIVER' || !driver.isActive) {
        throw new BadRequestException('Assigned driver is invalid or inactive');
      }

      if (dto.helperId) {
        const helper = await tx.transportStaff.findUnique({
          where: { tenantId_id: { tenantId, id: dto.helperId } },
        });
        if (!helper || helper.type !== 'HELPER' || !helper.isActive) {
          throw new BadRequestException('Assigned helper is invalid or inactive');
        }
      }

      const trip = await tx.transportTrip.create({
        data: {
          tenantId,
          routeId: dto.routeId,
          vehicleId: dto.vehicleId,
          driverId: dto.driverId,
          helperId: dto.helperId,
          tripType: dto.tripType,
          status: 'SCHEDULED',
          tripDate: new Date(dto.tripDate),
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.trip.created',
        entityType: 'TransportTrip',
        entityId: trip.id,
        details: { routeId: dto.routeId, tripType: dto.tripType, date: dto.tripDate },
      });

      return trip;
    });
  }

  async startTrip(tenantId: string, tripId: string, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const trip = await tx.transportTrip.findUnique({
        where: { tenantId_id: { tenantId, id: tripId } },
        include: { driver: true },
      });
      if (!trip) {
        throw new NotFoundException('Trip not found');
      }

      // If user is a DRIVER, verify they are assigned to this trip
      if (principal.role === 'DRIVER') {
        if (!trip.driver || trip.driver.userId !== principal.userId) {
          throw new ForbiddenException(
            'Access denied: You are not the assigned driver for this trip.',
          );
        }
      }

      if (trip.status === 'IN_PROGRESS') {
        return trip; // Idempotent
      }

      if (trip.status === 'COMPLETED' || trip.status === 'CANCELLED') {
        throw new BadRequestException(`Cannot start a trip that is already ${trip.status}.`);
      }

      const updated = await tx.transportTrip.update({
        where: { tenantId_id: { tenantId, id: tripId } },
        data: {
          status: 'IN_PROGRESS',
          startedAt: new Date(),
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.trip.started',
        entityType: 'TransportTrip',
        entityId: tripId,
        details: { startedAt: updated.startedAt },
      });

      return updated;
    });
  }

  async completeTrip(tenantId: string, tripId: string, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const trip = await tx.transportTrip.findUnique({
        where: { tenantId_id: { tenantId, id: tripId } },
        include: { driver: true },
      });
      if (!trip) {
        throw new NotFoundException('Trip not found');
      }

      if (principal.role === 'DRIVER') {
        if (!trip.driver || trip.driver.userId !== principal.userId) {
          throw new ForbiddenException(
            'Access denied: You are not the assigned driver for this trip.',
          );
        }
      }

      if (trip.status === 'COMPLETED') {
        return trip;
      }

      if (trip.status !== 'IN_PROGRESS') {
        throw new BadRequestException(`Cannot complete a trip with status ${trip.status}.`);
      }

      const updated = await tx.transportTrip.update({
        where: { tenantId_id: { tenantId, id: tripId } },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.trip.completed',
        entityType: 'TransportTrip',
        entityId: tripId,
        details: { completedAt: updated.completedAt },
      });

      return updated;
    });
  }

  async listTrips(
    tenantId: string,
    principal: AuthenticatedPrincipal,
    filter?: {
      routeId?: string | undefined;
      status?: string | undefined;
      date?: string | undefined;
      q?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    },
  ) {
    const page = Math.max(1, filter?.page ?? 1);
    const limit = Math.min(100, Math.max(1, filter?.limit ?? 50));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.TransportTripWhereInput = { tenantId };

      if (filter?.routeId) where.routeId = filter.routeId;
      if (filter?.status) where.status = filter.status as TransportTripStatus;
      if (filter?.date) where.tripDate = new Date(filter.date);

      if (filter?.q?.trim()) {
        const search = filter.q.trim();
        where.OR = [
          { route: { name: { contains: search, mode: 'insensitive' } } },
          { route: { code: { contains: search, mode: 'insensitive' } } },
          { vehicle: { registrationNumber: { contains: search, mode: 'insensitive' } } },
          { driver: { name: { contains: search, mode: 'insensitive' } } },
        ];
      }

      // Driver privacy: Driver sees only their assigned trips
      if (principal.role === 'DRIVER') {
        const staff = await tx.transportStaff.findFirst({
          where: { tenantId, userId: principal.userId, type: 'DRIVER' },
        });
        if (!staff) {
          return { data: [], total: 0, page, limit };
        }
        where.driverId = staff.id;
      }

      const [data, total] = await Promise.all([
        tx.transportTrip.findMany({
          where,
          include: {
            route: { select: { id: true, code: true, name: true } },
            vehicle: { select: { id: true, registrationNumber: true, vehicleType: true } },
            driver: { select: { id: true, name: true, phone: true } },
            helper: { select: { id: true, name: true, phone: true } },
            _count: { select: { attendances: true } },
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        tx.transportTrip.count({ where }),
      ]);

      return { data, total, page, limit };
    });
  }

  async getTrip(tenantId: string, tripId: string, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const trip = await tx.transportTrip.findUnique({
        where: { tenantId_id: { tenantId, id: tripId } },
        include: {
          route: { include: { stops: { orderBy: { sequence: 'asc' } } } },
          vehicle: true,
          driver: true,
          helper: true,
          attendances: {
            include: {
              student: { select: { id: true, nameEn: true, nameBn: true, studentCode: true } },
              stop: { select: { id: true, name: true, nameBn: true } },
            },
          },
        },
      });
      if (!trip) {
        throw new NotFoundException('Trip not found');
      }

      if (principal.role === 'DRIVER') {
        if (!trip.driver || trip.driver.userId !== principal.userId) {
          throw new ForbiddenException('Access denied: You are not authorized to view this trip.');
        }
      }

      return trip;
    });
  }

  // ==========================================================================
  // Boarding & Alighting Attendance with Guardian Notifications
  // ==========================================================================

  async recordAttendance(
    tenantId: string,
    dto: RecordAttendanceDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      // Validate trip
      const trip = await tx.transportTrip.findUnique({
        where: { tenantId_id: { tenantId, id: dto.tripId } },
        include: { vehicle: true },
      });
      if (!trip) {
        throw new NotFoundException('Trip not found');
      }
      if (trip.status !== 'IN_PROGRESS') {
        throw new BadRequestException(
          'Attendance can only be recorded during an active (IN_PROGRESS) trip.',
        );
      }

      // Validate student
      const student = await tx.student.findUnique({
        where: { tenantId_id: { tenantId, id: dto.studentId } },
      });
      if (!student) {
        throw new NotFoundException('Student not found');
      }

      // Validate stop
      const stop = await tx.transportStop.findUnique({
        where: { tenantId_id: { tenantId, id: dto.stopId } },
      });
      if (!stop || stop.routeId !== trip.routeId) {
        throw new BadRequestException('Stop does not belong to the trip route');
      }

      // Check config for notification preferences
      const config = await tx.transportConfig.findUnique({ where: { tenantId } });
      const shouldNotifyBoarding = config?.notifyGuardiansOnBoarding ?? true;
      const shouldNotifyAlighting = config?.notifyGuardiansOnAlighting ?? true;

      const record = await tx.transportAttendance.create({
        data: {
          tenantId,
          tripId: dto.tripId,
          studentId: dto.studentId,
          stopId: dto.stopId,
          eventType: dto.eventType,
          scanMethod: dto.scanMethod,
          scannedById: principal.userId,
        },
      });

      // Dispatch guardian notification
      let notificationDispatched = false;
      const shouldNotify =
        (dto.eventType === 'BOARDED' && shouldNotifyBoarding) ||
        (dto.eventType === 'ALIGHTED' && shouldNotifyAlighting);

      if (shouldNotify && this.notificationsService) {
        try {
          const studentGuardian = await tx.studentGuardian.findFirst({
            where: { tenantId, studentId: dto.studentId, isPrimary: true },
            include: { guardian: true },
          });

          if (studentGuardian?.guardian?.phone) {
            const timeStr = new Date().toLocaleTimeString('bn-BD', {
              timeZone: 'Asia/Dhaka',
              hour: '2-digit',
              minute: '2-digit',
            });

            const actionText = dto.eventType === 'BOARDED' ? 'বাসে উঠেছে' : 'বাস থেকে নেমেছে';
            const studentDisplayName = student.nameBn || student.nameEn;
            const message = `আপনার সন্তান ${studentDisplayName} ${actionText} (সময়: ${timeStr}, স্টপ: ${stop.nameBn || stop.name}, বাস: ${trip.vehicle.registrationNumber})।`;

            await this.notificationsService.sendSms(
              tenantId,
              {
                recipient: studentGuardian.guardian.phone,
                message,
              },
              principal,
            );
            notificationDispatched = true;

            await tx.transportAttendance.update({
              where: { tenantId_id: { tenantId, id: record.id } },
              data: {
                notificationSent: true,
                notificationChannel: 'SMS',
              },
            });
          }
        } catch {
          // Notification failures should never block attendance logging
        }
      }

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.attendance.recorded',
        entityType: 'TransportAttendance',
        entityId: record.id,
        details: {
          tripId: dto.tripId,
          studentId: dto.studentId,
          eventType: dto.eventType,
          notificationDispatched,
        },
      });

      return record;
    });
  }
}
