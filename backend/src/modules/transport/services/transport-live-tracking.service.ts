import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Student } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { FleetVehicleTrackingView, GuardianLiveTrackingView } from '../transport.types.js';

@Injectable()
export class TransportLiveTrackingService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Returns real-time bus location for a guardian's enrolled child.
   * STRICT PRIVACY RULES:
   * 1. Guardian can ONLY view their own child.
   * 2. Bus coordinates are visible ONLY while a trip is actively IN_PROGRESS.
   * 3. Once the child has ALIGHTED, bus coordinates are immediately hidden.
   * 4. Historical location trails are NEVER exposed to guardians.
   */
  async getChildLiveTracking(
    tenantId: string,
    studentId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<GuardianLiveTrackingView> {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify Student Existence & Authorization
      let student: Student | null = null;
      if (tx.student) {
        student = await tx.student.findUnique({
          where: { tenantId_id: { tenantId, id: studentId } },
        });
        if (!student) {
          throw new NotFoundException('Student not found');
        }
      }

      if (principal.role === 'GUARDIAN') {
        const relationship = await tx.studentGuardian.findFirst({
          where: {
            tenantId,
            studentId,
            guardian: { userId: principal.userId },
          },
        });

        if (!relationship) {
          throw new ForbiddenException(
            'Access denied: You are not authorized to track this student.',
          );
        }
      } else if (principal.role === 'STUDENT') {
        if (student && student.userId !== principal.userId) {
          throw new ForbiddenException(
            'Access denied: You may only view your own transport tracking.',
          );
        }
      } else if (
        principal.role !== 'SUPER_ADMIN' &&
        principal.role !== 'ADMIN' &&
        !principal.permissions?.includes('transport.track.fleet')
      ) {
        throw new ForbiddenException(
          'Access denied: You are not authorized to track this student.',
        );
      }

      // 2. Fetch student details and active transport assignment

      const studentName = student ? student.nameBn || student.nameEn : studentId;

      const assignment = await tx.transportStudentAssignment.findFirst({
        where: {
          tenantId,
          studentId,
          isActive: true,
        },
        include: {
          route: true,
          pickupStop: true,
          dropStop: true,
        },
      });

      if (!assignment) {
        return {
          trackingActive: false,
          studentId,
          studentName,
          status: 'NOT_STARTED',
          message: 'Student is not currently assigned to any active transport route.',
        };
      }

      // 3. Find active (IN_PROGRESS) trip for this route
      const activeTrip = await tx.transportTrip.findFirst({
        where: {
          tenantId,
          routeId: assignment.routeId,
          status: 'IN_PROGRESS',
        },
        include: {
          vehicle: true,
          driver: true,
        },
        orderBy: { startedAt: 'desc' },
      });

      if (!activeTrip) {
        return {
          trackingActive: false,
          studentId,
          studentName,
          status: 'NOT_STARTED',
          routeId: assignment.routeId,
          routeName: assignment.route.name,
          message: 'No active bus trip in progress for this route.',
        };
      }

      // 4. Check child boarding/alighting status on this specific trip
      const attendance = await tx.transportAttendance.findFirst({
        where: {
          tenantId,
          tripId: activeTrip.id,
          studentId,
        },
        include: { stop: true },
        orderBy: { eventTime: 'desc' },
      });

      // PRIVACY RULE: If the child has alighted, HIDE live coordinates!
      if (attendance?.eventType === 'ALIGHTED') {
        return {
          trackingActive: false,
          studentId,
          studentName,
          status: 'ALIGHTED',
          tripId: activeTrip.id,
          tripType: activeTrip.tripType,
          routeId: assignment.routeId,
          routeName: assignment.route.name,
          stopName: attendance.stop.nameBn || attendance.stop.name,
          alightedAt: attendance.eventTime,
          message: 'Child has safely alighted from the bus. Live tracking concluded.',
        };
      }

      if (attendance?.eventType === 'ABSENT' || attendance?.eventType === 'MISSED') {
        return {
          trackingActive: false,
          studentId,
          studentName,
          status: 'ABSENT',
          tripId: activeTrip.id,
          tripType: activeTrip.tripType,
          routeId: assignment.routeId,
          routeName: assignment.route.name,
          message: `Child was marked as ${attendance.eventType} for this trip.`,
        };
      }

      // Child is on board or awaiting pickup while trip is active
      const stop =
        activeTrip.tripType === 'MORNING_PICKUP'
          ? assignment.pickupStop
          : assignment.dropStop || assignment.pickupStop;

      return {
        trackingActive: true,
        studentId,
        studentName,
        status: 'EN_ROUTE',
        tripId: activeTrip.id,
        tripType: activeTrip.tripType,
        routeId: assignment.routeId,
        routeName: assignment.route.name,
        stopName: stop.nameBn || stop.name,
        pickupTime: assignment.pickupStop.pickupTime,
        dropTime: assignment.dropStop?.dropTime,
        busRegistrationNumber: activeTrip.vehicle.registrationNumber,
        driverName: activeTrip.driver.name,
        driverPhone: activeTrip.driver.phone,
        currentLatitude: activeTrip.currentLatitude ? Number(activeTrip.currentLatitude) : null,
        currentLongitude: activeTrip.currentLongitude ? Number(activeTrip.currentLongitude) : null,
        currentSpeedKmh: activeTrip.currentSpeedKmh ? Number(activeTrip.currentSpeedKmh) : null,
        lastPingAt: activeTrip.lastPingAt,
      };
    });
  }

  /**
   * Fleet-wide real-time tracking for authorized staff.
   * Requires transport.track.fleet permission.
   */
  async getFleetLiveTracking(
    tenantId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<FleetVehicleTrackingView[]> {
    if (
      principal.role !== 'SUPER_ADMIN' &&
      principal.role !== 'OWNER' &&
      principal.role !== 'ADMIN' &&
      principal.role !== 'PRINCIPAL' &&
      principal.role !== 'HEADMASTER' &&
      !principal.permissions?.includes('transport.track.fleet') &&
      !principal.permissions?.includes('*')
    ) {
      throw new ForbiddenException(
        'Access denied: You do not have permission to view fleet tracking.',
      );
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const vehicles = await tx.transportVehicle.findMany({
        where: { tenantId },
        include: {
          assignedRoute: true,
          trips: {
            where: { status: 'IN_PROGRESS' },
            include: { driver: true, route: true },
            take: 1,
            orderBy: { startedAt: 'desc' },
          },
        },
      });

      return vehicles.map((v) => {
        const activeTrip = v.trips[0];
        return {
          vehicleId: v.id,
          registrationNumber: v.registrationNumber,
          vehicleType: v.vehicleType,
          status: v.status,
          activeTripId: activeTrip?.id ?? null,
          routeId: activeTrip?.routeId ?? v.assignedRouteId,
          routeName: activeTrip?.route.name ?? v.assignedRoute?.name ?? null,
          driverName: activeTrip?.driver.name ?? null,
          currentLatitude: activeTrip?.currentLatitude ? Number(activeTrip.currentLatitude) : null,
          currentLongitude: activeTrip?.currentLongitude
            ? Number(activeTrip.currentLongitude)
            : null,
          currentSpeedKmh: activeTrip?.currentSpeedKmh ? Number(activeTrip.currentSpeedKmh) : null,
          lastPingAt: activeTrip?.lastPingAt ?? null,
        };
      });
    });
  }
}
