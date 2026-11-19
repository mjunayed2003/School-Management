import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { TransportTripService } from './services/transport-trip.service.js';
import { TransportScanMethod } from './transport.types.js';

export interface TransportStudentFeeInfo {
  hasTransport: boolean;
  routeId?: string;
  routeName?: string;
  monthlyFeeMinorUnits: bigint;
  direction?: string;
}

export interface TransportPublicService {
  getStudentTransportAssignment(
    tenantId: string,
    studentId: string,
  ): Promise<TransportStudentFeeInfo>;

  recordStudentTap(
    tenantId: string,
    tripId: string,
    studentId: string,
    stopId: string,
    scanMethod: TransportScanMethod,
    principal: AuthenticatedPrincipal,
  ): Promise<{ success: boolean; eventType: string }>;
}

@Injectable()
export class TransportPublicServiceImpl implements TransportPublicService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(TransportTripService)
    private readonly tripService: TransportTripService,
  ) {}

  async getStudentTransportAssignment(
    tenantId: string,
    studentId: string,
  ): Promise<TransportStudentFeeInfo> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const assignment = await tx.transportStudentAssignment.findFirst({
        where: { tenantId, studentId, isActive: true },
        include: { route: true },
      });

      if (!assignment) {
        return {
          hasTransport: false,
          monthlyFeeMinorUnits: 0n,
        };
      }

      return {
        hasTransport: true,
        routeId: assignment.routeId,
        routeName: assignment.route.name,
        monthlyFeeMinorUnits: assignment.monthlyFeeMinorUnits,
        direction: assignment.direction,
      };
    });
  }

  async recordStudentTap(
    tenantId: string,
    tripId: string,
    studentId: string,
    stopId: string,
    scanMethod: TransportScanMethod,
    principal: AuthenticatedPrincipal,
  ): Promise<{ success: boolean; eventType: string }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      // Determine if student has already boarded on this trip
      const existing = await tx.transportAttendance.findFirst({
        where: { tenantId, tripId, studentId, eventType: 'BOARDED' },
      });

      const eventType = existing ? 'ALIGHTED' : 'BOARDED';

      await this.tripService.recordAttendance(
        tenantId,
        {
          tripId,
          studentId,
          stopId,
          eventType,
          scanMethod,
        },
        principal,
      );

      return { success: true, eventType };
    });
  }
}
