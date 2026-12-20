import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { RedisService } from '../../../core/security/redis.service.js';
import type { AttendancePublicService } from '../../attendance/attendance.public-api.js';
import { DeviceAnomalyService } from './device-anomaly.service.js';
import { DevicePersonMappingService } from './device-person-mapping.service.js';
import { DeviceCardService } from './device-card.service.js';
import type { DeviceEventItemDto, IngestDeviceEventsBatchDto } from '../dto/ingest-events.dto.js';
import type { Device } from '@prisma/client';

export interface IngestBatchResult {
  totalReceived: number;
  processed: number;
  skippedDuplicates: number;
  anomaliesDetected: number;
  attendanceRecorded: number;
}

const FORBIDDEN_BIOMETRIC_FIELDS = [
  'template',
  'biometric',
  'fingerprint',
  'finger_template',
  'face_template',
  'facial_data',
  'minutiae',
  'iris',
  'palm',
];

const MAX_INGEST_RPM_PER_DEVICE = 120; // 120 requests per minute per device

@Injectable()
export class DeviceIngestService {
  private readonly logger = new Logger(DeviceIngestService.name);
  private readonly memoryRateLimiter = new Map<string, { count: number; resetAt: number }>();

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(DeviceAnomalyService)
    private readonly anomalyService: DeviceAnomalyService,
    @Inject(DevicePersonMappingService)
    private readonly personMappingService: DevicePersonMappingService,
    @Inject(DeviceCardService)
    private readonly cardService: DeviceCardService,
    @Optional()
    @Inject('AttendancePublicService')
    private readonly attendanceService?: AttendancePublicService,
    @Optional()
    @Inject(RedisService)
    private readonly redisService?: RedisService,
  ) {}

  /**
   * Applies sliding-window per-device rate limiting (Redis with in-memory fallback).
   */
  private async checkRateLimit(tenantId: string, deviceId: string): Promise<void> {
    const key = `ratelimit:device:${tenantId}:${deviceId}`;
    const redis = this.redisService?.getClient();

    if (redis) {
      try {
        const current = await redis.incr(key);
        if (current === 1) {
          await redis.expire(key, 60);
        }
        if (current > MAX_INGEST_RPM_PER_DEVICE) {
          throw new HttpException(
            'Device event ingest rate limit exceeded (max 120 rpm). Please backoff.',
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
        return;
      } catch (err) {
        if (err instanceof HttpException) throw err;
        this.logger.warn(
          `Redis rate limit failed, falling back to memory: ${(err as Error).message}`,
        );
      }
    }

    // In-memory fallback
    const now = Date.now();
    const entry = this.memoryRateLimiter.get(key);
    if (!entry || now > entry.resetAt) {
      this.memoryRateLimiter.set(key, { count: 1, resetAt: now + 60000 });
      return;
    }

    entry.count += 1;
    if (entry.count > MAX_INGEST_RPM_PER_DEVICE) {
      throw new HttpException(
        'Device event ingest rate limit exceeded (max 120 rpm). Please backoff.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /**
   * Verifies no biometric template payload keys are present.
   */
  private verifyNoBiometricData(events: DeviceEventItemDto[]): void {
    for (const event of events) {
      const keys = Object.keys(event as unknown as Record<string, unknown>);
      for (const k of keys) {
        const lower = k.toLowerCase();
        for (const forbidden of FORBIDDEN_BIOMETRIC_FIELDS) {
          if (lower.includes(forbidden)) {
            throw new BadRequestException(
              `Biometric templates or sensitive raw biometrics are strictly forbidden from cloud ingestion: field "${k}" detected`,
            );
          }
        }
      }
    }
  }

  /**
   * Ingests a batch of attendance events from an authenticated device.
   * Completely idempotent per (device_id, person_id, event_time).
   */
  async ingestBatch(
    tenantId: string,
    device: Device,
    dto: IngestDeviceEventsBatchDto,
  ): Promise<IngestBatchResult> {
    // 1. Rate limiting check
    await this.checkRateLimit(tenantId, device.id);

    // 2. Strict biometric rejection
    this.verifyNoBiometricData(dto.events);

    let processed = 0;
    let skippedDuplicates = 0;
    let anomaliesDetected = 0;
    let attendanceRecorded = 0;

    // Process each event inside tenant transaction
    for (const item of dto.events) {
      const eventDate = new Date(item.time);
      const trimmedPersonId = item.personId?.trim();
      const trimmedCardUid = item.rawCardUid?.trim();

      if (!trimmedPersonId && !trimmedCardUid) {
        throw new BadRequestException(
          'Each device event must include at least personId or rawCardUid',
        );
      }

      // Never persist raw RFID UID; derive a non-reversible opaque identifier when RFID-only
      const effectivePersonId =
        trimmedPersonId ||
        `CARD:${this.cardService.calculateCardHash(trimmedCardUid!).cardHash.slice(0, 16)}`;

      await this.tenantDb.run(tenantId, async (tx) => {
        // A. Idempotency check: (tenant_id, device_id, person_id, event_time)
        const existingEvent = await tx.deviceAttendanceEvent.findUnique({
          where: {
            tenantId_deviceId_personId_eventTime: {
              tenantId,
              deviceId: device.id,
              personId: effectivePersonId,
              eventTime: eventDate,
            },
          },
        });

        if (existingEvent) {
          skippedDuplicates++;
          return;
        }

        // B. Resolve person identity (PIN mapping or RFID Card)
        let resolvedTarget: { targetType: 'STUDENT' | 'TEACHER'; targetId: string } | null = null;

        // Try direct personId mapping when an explicit terminal PIN was provided
        if (trimmedPersonId) {
          const personMapping = await tx.devicePersonMapping.findUnique({
            where: {
              tenantId_personId: {
                tenantId,
                personId: trimmedPersonId,
              },
            },
          });

          if (personMapping) {
            const targetId = personMapping.studentId || personMapping.teacherId;
            if (targetId) {
              resolvedTarget = {
                targetType: personMapping.targetType as 'STUDENT' | 'TEACHER',
                targetId,
              };
            }
          }
        }

        if (!resolvedTarget && trimmedCardUid) {
          // Try RFID card lookup
          const card = await this.cardService.resolveCard(tenantId, trimmedCardUid);
          if (card) {
            const targetId = card.studentId || card.teacherId;
            if (targetId) {
              resolvedTarget = {
                targetType: card.targetType,
                targetId,
              };
            }
          }
        }

        // C. Detect anomalies
        const anomalies = await this.anomalyService.detectAnomalies(tx, {
          tenantId,
          device,
          personId: effectivePersonId,
          eventTime: eventDate,
          direction: item.direction,
          rawCardUid: trimmedCardUid,
          isResolvedPerson: !!resolvedTarget,
        });

        const hasAnomalies = anomalies.length > 0;
        if (hasAnomalies) {
          anomaliesDetected += anomalies.length;
          for (const anom of anomalies) {
            await this.anomalyService.recordAnomaly(
              tx,
              tenantId,
              device.id,
              effectivePersonId,
              eventDate,
              anom,
            );
          }
        }

        // D. Convert to attendance record via AttendancePublicService
        let attendanceRecordId: string | undefined;

        // Do not convert to attendance if it's an unmapped person or impossible travel
        const hasBlockingAnomaly = anomalies.some(
          (a) =>
            a.anomalyType === 'UNKNOWN_PERSON' ||
            a.anomalyType === 'IMPOSSIBLE_TRAVEL' ||
            a.anomalyType === 'FUTURE_EVENT',
        );

        if (resolvedTarget && !hasBlockingAnomaly && this.attendanceService) {
          try {
            const attResult = await this.attendanceService.recordDeviceAttendance(tenantId, {
              personType: resolvedTarget.targetType,
              personId: resolvedTarget.targetId,
              eventTime: eventDate,
              direction: item.direction,
              deviceId: device.id,
              deviceName: device.name,
            });

            if (attResult.success && attResult.recordId) {
              attendanceRecordId = attResult.recordId;
              attendanceRecorded++;
            }
          } catch (err) {
            this.logger.error(
              `Failed to record attendance for person ${effectivePersonId} at ${eventDate.toISOString()}: ${(err as Error).message}`,
            );
          }
        }

        // E. Persist DeviceAttendanceEvent
        await tx.deviceAttendanceEvent.create({
          data: {
            tenantId,
            deviceId: device.id,
            personId: effectivePersonId,
            eventTime: eventDate,
            direction: item.direction,
            isProcessed: true,
            processedAt: new Date(),
            attendanceRecordId: attendanceRecordId ?? null,
            isAnomaly: hasAnomalies,
            rawPayload: {
              verifyMode: item.verifyMode,
              hasCardUid: !!trimmedCardUid,
            },
          },
        });

        processed++;
      });
    }

    // Update device lastSyncAt
    await this.tenantDb.run(tenantId, async (tx) => {
      await tx.device.update({
        where: { tenantId_id: { tenantId, id: device.id } },
        data: {
          lastSyncAt: new Date(),
        },
      });
    });

    return {
      totalReceived: dto.events.length,
      processed,
      skippedDuplicates,
      anomaliesDetected,
      attendanceRecorded,
    };
  }
}
