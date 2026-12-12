import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { DeviceAnomalySeverity, DeviceAnomalyStatus, DeviceAnomalyType } from '../devices.types.js';
import type { ReviewAnomalyDto } from '../dto/review-anomaly.dto.js';
import type { Device, DeviceEventAnomaly } from '@prisma/client';

export interface AnomalyDetectionContext {
  tenantId: string;
  device: Device;
  personId: string;
  eventTime: Date;
  direction: string;
  rawCardUid?: string | undefined;
  isResolvedPerson: boolean;
}

export interface DetectedAnomaly {
  anomalyType: DeviceAnomalyType;
  severity: DeviceAnomalySeverity;
  details: Record<string, unknown>;
}

const DUPLICATE_WINDOW_MS = 120 * 1000; // 2 minutes anti-passback
const IMPOSSIBLE_TRAVEL_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const FUTURE_TOLERANCE_MS = 10 * 60 * 1000; // 10 minutes
const PAST_LIMIT_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

@Injectable()
export class DeviceAnomalyService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Analyzes an event against past events and contextual rules to detect anomalies.
   * Runs within the active tenant transaction to ensure isolation.
   */
  async detectAnomalies(tx: TenantTx, ctx: AnomalyDetectionContext): Promise<DetectedAnomaly[]> {
    const anomalies: DetectedAnomaly[] = [];
    const eventMs = ctx.eventTime.getTime();
    const nowMs = Date.now();

    // 1. Future event check
    if (eventMs > nowMs + FUTURE_TOLERANCE_MS) {
      anomalies.push({
        anomalyType: DeviceAnomalyType.FUTURE_EVENT,
        severity: DeviceAnomalySeverity.HIGH,
        details: {
          eventTime: ctx.eventTime.toISOString(),
          serverTime: new Date(nowMs).toISOString(),
          offsetSeconds: Math.round((eventMs - nowMs) / 1000),
          reason: 'Event timestamp is more than 10 minutes in the future',
        },
      });
    }

    // 2. Far past event check
    if (eventMs < nowMs - PAST_LIMIT_MS) {
      anomalies.push({
        anomalyType: DeviceAnomalyType.FAR_PAST_EVENT,
        severity: DeviceAnomalySeverity.MEDIUM,
        details: {
          eventTime: ctx.eventTime.toISOString(),
          serverTime: new Date(nowMs).toISOString(),
          ageDays: Math.round((nowMs - eventMs) / (24 * 3600 * 1000)),
          reason: 'Event timestamp is older than 7 days',
        },
      });
    }

    // 3. Unknown person check
    if (!ctx.isResolvedPerson) {
      anomalies.push({
        anomalyType: DeviceAnomalyType.UNKNOWN_PERSON,
        severity: DeviceAnomalySeverity.MEDIUM,
        details: {
          personId: ctx.personId,
          rawCardUid: ctx.rawCardUid ? '***' + ctx.rawCardUid.slice(-4) : undefined,
          reason: 'Person identifier is not enrolled or mapped to any student or staff',
        },
      });
    }

    // 4. Duplicate punch / Anti-passback check (on same device within window)
    const recentDuplicate = await tx.deviceAttendanceEvent.findFirst({
      where: {
        tenantId: ctx.tenantId,
        deviceId: ctx.device.id,
        personId: ctx.personId,
        eventTime: {
          gte: new Date(eventMs - DUPLICATE_WINDOW_MS),
          lte: new Date(eventMs + DUPLICATE_WINDOW_MS),
        },
      },
    });

    if (recentDuplicate) {
      anomalies.push({
        anomalyType: DeviceAnomalyType.RAPID_DUPLICATE_PUNCH,
        severity: DeviceAnomalySeverity.LOW,
        details: {
          firstEventTime: recentDuplicate.eventTime.toISOString(),
          secondEventTime: ctx.eventTime.toISOString(),
          windowSeconds: DUPLICATE_WINDOW_MS / 1000,
          reason: 'Multiple punches within anti-passback window on same terminal',
        },
      });
    }

    // 5. Impossible travel check (different devices in different locations within 5 minutes)
    const recentOtherLocation = await tx.deviceAttendanceEvent.findFirst({
      where: {
        tenantId: ctx.tenantId,
        personId: ctx.personId,
        deviceId: { not: ctx.device.id },
        eventTime: {
          gte: new Date(eventMs - IMPOSSIBLE_TRAVEL_WINDOW_MS),
          lte: new Date(eventMs + IMPOSSIBLE_TRAVEL_WINDOW_MS),
        },
      },
      include: {
        device: {
          select: {
            id: true,
            location: true,
            name: true,
          },
        },
      },
    });

    if (
      recentOtherLocation &&
      recentOtherLocation.device &&
      recentOtherLocation.device.location !== ctx.device.location
    ) {
      anomalies.push({
        anomalyType: DeviceAnomalyType.IMPOSSIBLE_TRAVEL,
        severity: DeviceAnomalySeverity.HIGH,
        details: {
          currentDeviceId: ctx.device.id,
          currentLocation: ctx.device.location,
          priorDeviceId: recentOtherLocation.device.id,
          priorLocation: recentOtherLocation.device.location,
          priorEventTime: recentOtherLocation.eventTime.toISOString(),
          reason: `Punched at "${ctx.device.location}" and "${recentOtherLocation.device.location}" within 5 minutes`,
        },
      });
    }

    return anomalies;
  }

  /**
   * Persists an anomaly to the database for human staff review.
   */
  async recordAnomaly(
    tx: TenantTx,
    tenantId: string,
    deviceId: string,
    personId: string,
    eventTime: Date,
    anomaly: DetectedAnomaly,
  ): Promise<DeviceEventAnomaly> {
    return tx.deviceEventAnomaly.create({
      data: {
        tenantId,
        deviceId,
        personId,
        eventTime,
        anomalyType: anomaly.anomalyType,
        severity: anomaly.severity,
        details: anomaly.details as Prisma.InputJsonValue,
        status: DeviceAnomalyStatus.PENDING_REVIEW,
      },
    });
  }

  /**
   * Staff review action for resolving or dismissing an anomaly.
   */
  async reviewAnomaly(
    tenantId: string,
    anomalyId: string,
    dto: ReviewAnomalyDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DeviceEventAnomaly> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const anomaly = await tx.deviceEventAnomaly.findFirst({
        where: { tenantId, id: anomalyId },
      });

      if (!anomaly) {
        throw new NotFoundException(`Anomaly ${anomalyId} not found`);
      }

      const updated = await tx.deviceEventAnomaly.update({
        where: { tenantId_id: { tenantId, id: anomalyId } },
        data: {
          status: dto.status,
          reviewedById: principal.userId,
          reviewedAt: new Date(),
          reviewNotes: dto.reviewNotes ?? null,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'DEVICE_ANOMALY_REVIEWED',
        entityType: 'DEVICE_ANOMALY',
        entityId: anomalyId,
        newValues: {
          newStatus: dto.status,
          reviewNotes: dto.reviewNotes,
        },
      });

      return updated;
    });
  }

  /**
   * Lists anomalies for review with device metadata, search, and pagination.
   */
  async listAnomalies(
    tenantId: string,
    filter?: {
      page?: number;
      limit?: number;
      q?: string;
      deviceId?: string;
      status?: DeviceAnomalyStatus;
      severity?: DeviceAnomalySeverity;
    },
  ): Promise<{ data: DeviceEventAnomaly[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, filter?.page ?? 1);
    const limit = Math.min(100, Math.max(1, filter?.limit ?? 50));
    const q = filter?.q?.trim();

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Record<string, unknown> = { tenantId };
      if (filter?.deviceId) where.deviceId = filter.deviceId;
      if (filter?.status) where.status = filter.status;
      if (filter?.severity) where.severity = filter.severity;
      if (q) {
        where.OR = [
          { personId: { contains: q, mode: 'insensitive' } },
          { reviewNotes: { contains: q, mode: 'insensitive' } },
          { device: { name: { contains: q, mode: 'insensitive' } } },
          { device: { location: { contains: q, mode: 'insensitive' } } },
        ];
      }

      const [data, total] = await Promise.all([
        tx.deviceEventAnomaly.findMany({
          where,
          include: {
            device: { select: { id: true, name: true, location: true, deviceType: true } },
          },
          orderBy: { eventTime: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        tx.deviceEventAnomaly.count({ where }),
      ]);

      return { data, total, page, limit };
    });
  }
}
