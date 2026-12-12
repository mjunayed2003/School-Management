import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { CipherService } from '../../../core/security/cipher.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { GpsIngestBatchDto, RegisterTrackerDto } from '../dto/tracker.dto.js';
import type { TransportTracker } from '@prisma/client';

export interface TrackerRegistrationResponse {
  tracker: TransportTracker;
  rawSecret: string;
}

@Injectable()
export class TransportTrackerService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(CipherService)
    private readonly cipherService: CipherService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async registerTracker(
    tenantId: string,
    dto: RegisterTrackerDto,
    principal: AuthenticatedPrincipal,
  ): Promise<TrackerRegistrationResponse> {
    return this.tenantDb.run(tenantId, async (tx) => {
      // Validate vehicle
      const vehicle = await tx.transportVehicle.findUnique({
        where: { tenantId_id: { tenantId, id: dto.vehicleId } },
      });
      if (!vehicle) {
        throw new NotFoundException('Vehicle not found');
      }

      const existingByVehicle = await tx.transportTracker.findUnique({
        where: { tenantId_vehicleId: { tenantId, vehicleId: dto.vehicleId } },
      });
      if (existingByVehicle) {
        throw new BadRequestException('Vehicle already has an assigned GPS tracker');
      }

      const existingByImei = await tx.transportTracker.findUnique({
        where: { tenantId_imei: { tenantId, imei: dto.imei } },
      });
      if (existingByImei) {
        throw new BadRequestException('A tracker with this IMEI already exists in this tenant');
      }

      const rawSecret = crypto.randomBytes(32).toString('hex');
      const secretCipher = this.cipherService.encrypt(rawSecret);
      const secretLastFour = rawSecret.slice(-4);

      const tracker = await tx.transportTracker.create({
        data: {
          tenantId,
          vehicleId: dto.vehicleId,
          imei: dto.imei,
          deviceModel: dto.deviceModel,
          secretCipher,
          secretLastFour,
          status: 'ACTIVE',
        },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.tracker.registered',
        entityType: 'TransportTracker',
        entityId: tracker.id,
        details: { vehicleId: dto.vehicleId, imei: dto.imei },
      });

      return { tracker, rawSecret };
    });
  }

  async rotateSecret(
    tenantId: string,
    trackerId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ rawSecret: string; secretLastFour: string }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const tracker = await tx.transportTracker.findUnique({
        where: { tenantId_id: { tenantId, id: trackerId } },
      });
      if (!tracker) {
        throw new NotFoundException('Tracker not found');
      }

      const rawSecret = crypto.randomBytes(32).toString('hex');
      const secretCipher = this.cipherService.encrypt(rawSecret);
      const secretLastFour = rawSecret.slice(-4);

      await tx.transportTracker.update({
        where: { tenantId_id: { tenantId, id: trackerId } },
        data: { secretCipher, secretLastFour },
      });

      await this.auditService.log({
        tenantId,
        userId: principal.userId,
        action: 'transport.tracker.secret_rotated',
        entityType: 'TransportTracker',
        entityId: trackerId,
        details: { secretLastFour },
      });

      return { rawSecret, secretLastFour };
    });
  }

  async listTrackers(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.transportTracker.findMany({
        where: { tenantId },
        select: {
          id: true,
          tenantId: true,
          vehicleId: true,
          imei: true,
          secretLastFour: true,
          status: true,
          lastPingAt: true,
          lastLatitude: true,
          lastLongitude: true,
          lastSpeedKmh: true,
          createdAt: true,
          updatedAt: true,
          vehicle: { select: { id: true, registrationNumber: true, vehicleType: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
    });
  }

  /**
   * Ingests a batch of GPS coordinates from an authenticated hardware tracker.
   * Performs strict validation on coordinate realism, speed boundaries, and generates alerts.
   */
  async ingestGpsPoints(
    tenantId: string,
    trackerId: string,
    batchDto: GpsIngestBatchDto,
  ): Promise<{ ingestedCount: number; alertsGenerated: number }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const tracker = await tx.transportTracker.findUnique({
        where: { tenantId_id: { tenantId, id: trackerId } },
        include: { vehicle: true },
      });
      if (!tracker || tracker.status !== 'ACTIVE') {
        throw new BadRequestException('Tracker is not active or not recognized');
      }

      // Check tenant transport configuration (for speed limit)
      const config = await tx.transportConfig.findUnique({ where: { tenantId } });
      const maxSpeedKmh = config?.maxSpeedKmh ?? 60;

      // Find current active trip for this vehicle
      const activeTrip = await tx.transportTrip.findFirst({
        where: {
          tenantId,
          vehicleId: tracker.vehicleId,
          status: 'IN_PROGRESS',
        },
      });

      let alertsCount = 0;
      let lastPoint = batchDto.points[0];

      for (const pt of batchDto.points) {
        // Strict Schema & Coordinate Sanity Checks
        if (isNaN(pt.latitude) || isNaN(pt.longitude) || isNaN(pt.speedKmh)) {
          throw new BadRequestException('Malformed GPS coordinates or speed');
        }

        // Reject Null Island (0.0, 0.0)
        if (Math.abs(pt.latitude) < 0.0001 && Math.abs(pt.longitude) < 0.0001) {
          throw new BadRequestException(
            'Invalid GPS point: Null Island (0,0) coordinates rejected',
          );
        }

        // Global Latitude / Longitude limits
        if (pt.latitude < -90 || pt.latitude > 90 || pt.longitude < -180 || pt.longitude > 180) {
          throw new BadRequestException('Coordinates outside valid earthly boundaries');
        }

        // Speed Limits: Reject impossible speed (> 140 km/h) or negative speed
        if (pt.speedKmh < 0 || pt.speedKmh > 140) {
          throw new BadRequestException(
            `Impossible speed (${pt.speedKmh} km/h) detected for transport vehicle`,
          );
        }

        const recordedDate = new Date(pt.recordedAt);
        if (isNaN(recordedDate.getTime())) {
          throw new BadRequestException('Invalid recordedAt timestamp');
        }

        // Record point into location trail
        await tx.transportLocationTrail.create({
          data: {
            tenantId,
            vehicleId: tracker.vehicleId,
            tripId: activeTrip?.id ?? null,
            latitude: pt.latitude,
            longitude: pt.longitude,
            speedKmh: pt.speedKmh,
            heading: pt.heading ?? null,
            recordedAt: recordedDate,
          },
        });

        // Speeding alert evaluation
        if (pt.speedKmh > maxSpeedKmh) {
          const excess = pt.speedKmh - maxSpeedKmh;
          const severity = excess >= 20 ? 'CRITICAL' : 'WARNING';

          await tx.transportAlert.create({
            data: {
              tenantId,
              vehicleId: tracker.vehicleId,
              tripId: activeTrip?.id ?? null,
              alertType: 'SPEEDING',
              severity,
              message: `Vehicle ${tracker.vehicle.registrationNumber} exceeded speed limit: ${pt.speedKmh} km/h (Limit: ${maxSpeedKmh} km/h)`,
              metadata: {
                recordedSpeed: pt.speedKmh,
                speedLimit: maxSpeedKmh,
                latitude: pt.latitude,
                longitude: pt.longitude,
              },
            },
          });
          alertsCount++;
        }

        lastPoint = pt;
      }

      if (!lastPoint) {
        return {
          ingestedCount: 0,
          alertsGenerated: alertsCount,
        };
      }

      // Update latest position on tracker, vehicle, and active trip
      const lastRecordedAt = new Date(lastPoint.recordedAt);

      await tx.transportTracker.update({
        where: { tenantId_id: { tenantId, id: trackerId } },
        data: {
          lastPingAt: lastRecordedAt,
          lastLatitude: lastPoint.latitude,
          lastLongitude: lastPoint.longitude,
          lastSpeedKmh: lastPoint.speedKmh,
        },
      });

      if (activeTrip) {
        await tx.transportTrip.update({
          where: { tenantId_id: { tenantId, id: activeTrip.id } },
          data: {
            lastPingAt: lastRecordedAt,
            currentLatitude: lastPoint.latitude,
            currentLongitude: lastPoint.longitude,
            currentSpeedKmh: lastPoint.speedKmh,
          },
        });
      }

      return {
        ingestedCount: batchDto.points.length,
        alertsGenerated: alertsCount,
      };
    });
  }
}
