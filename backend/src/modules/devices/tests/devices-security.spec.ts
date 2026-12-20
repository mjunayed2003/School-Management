import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as crypto from 'crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DeviceAuthGuard } from '../guards/device-auth.guard.js';
import { DeviceIngestService } from '../services/device-ingest.service.js';
import { DeviceRegistryService } from '../services/device-registry.service.js';
import { DeviceCardService } from '../services/device-card.service.js';
import { DeviceAnomalyService } from '../services/device-anomaly.service.js';
import { DevicePersonMappingService } from '../services/device-person-mapping.service.js';
import { IngestDeviceEventsBatchDto } from '../dto/ingest-events.dto.js';
import { AttendancePublicServiceImpl } from '../../attendance/attendance.public-api.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { CipherService } from '../../../core/security/cipher.service.js';
import type { ConfigService } from '../../../core/config/config.service.js';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { AttendancePublicService } from '../../attendance/attendance.public-api.js';
import { DeviceAnomalyType } from '../devices.types.js';

describe('Devices Module Security & Functionality Tests', () => {
  const tenantA = '11111111-1111-1111-1111-111111111111';
  const tenantB = '22222222-2222-2222-2222-222222222222';
  const deviceAId = '33333333-3333-3333-3333-333333333333';
  const rawSecretA = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

  let mockTenantDb: Partial<TenantDbService>;
  let mockCipherService: Partial<CipherService>;
  let mockConfigService: Partial<ConfigService>;
  let mockAuditService: Partial<AuditService>;
  let mockAttendanceService: Partial<AttendancePublicService>;

  beforeEach(() => {
    mockCipherService = {
      encrypt: vi.fn((plain: string) => `encrypted:${plain}`),
      decrypt: vi.fn((bundle: string) => bundle.replace('encrypted:', '')),
    };

    mockConfigService = {
      get: vi.fn(() => ({ unwrap: () => 'test-blind-index-pepper-for-cards-32chars!' }) as any),
    };

    mockAuditService = {
      record: vi.fn().mockResolvedValue({ id: 'audit-1' } as any),
    };

    mockAttendanceService = {
      recordDeviceAttendance: vi.fn().mockResolvedValue({
        success: true,
        action: 'RECORDED',
        recordId: 'att-rec-1',
      }),
    };
  });

  describe('DeviceAuthGuard (HMAC, Timestamps, Nonces, Replay & Revocation)', () => {
    it('rejects requests with missing authentication headers', async () => {
      const guard = new DeviceAuthGuard(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
      );

      const mockReq = {
        headers: {},
        method: 'POST',
        originalUrl: '/devices/events',
      };

      const mockContext = {
        switchToHttp: () => ({ getRequest: () => mockReq }),
      } as any;

      await expect(guard.canActivate(mockContext)).rejects.toThrow(
        'Missing required device authentication headers',
      );
    });

    it('rejects requests with clock skew > 5 minutes (stale timestamp)', async () => {
      const guard = new DeviceAuthGuard(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
      );

      const staleTime = new Date(Date.now() - 6 * 60 * 1000).toISOString();
      const mockReq = {
        headers: {
          'x-device-id': deviceAId,
          'x-tenant-id': tenantA,
          'x-timestamp': staleTime,
          'x-nonce': crypto.randomUUID(),
          'x-signature': 'deadbeef',
        },
        method: 'POST',
        originalUrl: '/devices/events',
      };

      const mockContext = {
        switchToHttp: () => ({ getRequest: () => mockReq }),
      } as any;

      await expect(guard.canActivate(mockContext)).rejects.toThrow(
        'Request timestamp is outside the allowed 5-minute clock skew window',
      );
    });

    it('rejects unknown or revoked devices', async () => {
      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            device: {
              findFirst: vi.fn().mockResolvedValue({
                id: deviceAId,
                tenantId: tenantA,
                status: 'REVOKED',
                credentialCipher: `encrypted:${rawSecretA}`,
              }),
            },
          };
          return fn(tx);
        }),
      };

      const guard = new DeviceAuthGuard(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
      );

      const mockReq = {
        headers: {
          'x-device-id': deviceAId,
          'x-tenant-id': tenantA,
          'x-timestamp': new Date().toISOString(),
          'x-nonce': crypto.randomUUID(),
          'x-signature': 'deadbeef',
        },
        method: 'POST',
        originalUrl: '/devices/events',
      };

      const mockContext = {
        switchToHttp: () => ({ getRequest: () => mockReq }),
      } as any;

      await expect(guard.canActivate(mockContext)).rejects.toThrow(
        'Device is not active (status: REVOKED)',
      );
    });

    it('rejects replayed nonces', async () => {
      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            device: {
              findFirst: vi.fn().mockResolvedValue({
                id: deviceAId,
                tenantId: tenantA,
                status: 'ACTIVE',
                credentialCipher: `encrypted:${rawSecretA}`,
              }),
            },
            deviceNonce: {
              findUnique: vi.fn().mockResolvedValue({ id: 'nonce-1' }), // Already exists!
            },
          };
          return fn(tx);
        }),
      };

      const guard = new DeviceAuthGuard(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
      );

      const timestamp = new Date().toISOString();
      const nonce = 'replayed-nonce-12345';
      const bodyHash = crypto.createHash('sha256').update('').digest('hex');
      const canonical = `POST\n/devices/events\n${timestamp}\n${nonce}\n${bodyHash}`;
      const validSig = crypto.createHmac('sha256', rawSecretA).update(canonical).digest('hex');

      const mockReq = {
        headers: {
          'x-device-id': deviceAId,
          'x-tenant-id': tenantA,
          'x-timestamp': timestamp,
          'x-nonce': nonce,
          'x-signature': validSig,
        },
        method: 'POST',
        originalUrl: '/devices/events',
      };

      const mockContext = {
        switchToHttp: () => ({ getRequest: () => mockReq }),
      } as any;

      await expect(guard.canActivate(mockContext)).rejects.toThrow(
        'Replayed nonce detected; request rejected',
      );
    });

    it('accepts valid HMAC signature and rejects forged/tampered signature', async () => {
      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            device: {
              findFirst: vi.fn().mockResolvedValue({
                id: deviceAId,
                tenantId: tenantA,
                status: 'ACTIVE',
                credentialCipher: `encrypted:${rawSecretA}`,
              }),
              update: vi.fn().mockResolvedValue({}),
            },
            deviceNonce: {
              findUnique: vi.fn().mockResolvedValue(null),
              create: vi.fn().mockResolvedValue({ id: 'nonce-created' }),
            },
          };
          return fn(tx);
        }),
      };

      const guard = new DeviceAuthGuard(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
      );

      const timestamp = new Date().toISOString();
      const nonce = crypto.randomUUID();
      const method = 'POST';
      const path = '/devices/events';
      const body = JSON.stringify({
        events: [{ personId: '101', time: timestamp, direction: 'IN' }],
      });
      const bodyHash = crypto.createHash('sha256').update(body).digest('hex');

      const canonicalString = `${method}\n${path}\n${timestamp}\n${nonce}\n${bodyHash}`;
      const validSig = crypto
        .createHmac('sha256', rawSecretA)
        .update(canonicalString)
        .digest('hex');

      // 1. Valid signature passes
      const validReq: any = {
        headers: {
          'x-device-id': deviceAId,
          'x-tenant-id': tenantA,
          'x-timestamp': timestamp,
          'x-nonce': nonce,
          'x-signature': validSig,
        },
        method,
        originalUrl: path,
        body: JSON.parse(body),
        rawBody: body,
      };

      const validContext = {
        switchToHttp: () => ({ getRequest: () => validReq }),
      } as any;

      const result = await guard.canActivate(validContext);
      expect(result).toBe(true);
      expect(validReq.device).toBeDefined();
      expect(validReq.tenantId).toBe(tenantA);

      // 2. Tampered signature fails
      const tamperedSig = validSig.slice(0, -4) + '0000';
      const invalidReq: any = {
        ...validReq,
        headers: {
          ...validReq.headers,
          'x-signature': tamperedSig,
        },
      };

      const invalidContext = {
        switchToHttp: () => ({ getRequest: () => invalidReq }),
      } as any;

      await expect(guard.canActivate(invalidContext)).rejects.toThrow('Invalid device signature');
    });
  });

  describe('Biometric Template Rejection & Strict Schema', () => {
    it('strictly rejects any biometric template fields in the payload', async () => {
      const anomalyService = new DeviceAnomalyService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );
      const personMappingService = new DevicePersonMappingService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );
      const cardService = new DeviceCardService(
        mockTenantDb as TenantDbService,
        mockConfigService as ConfigService,
        mockAuditService as AuditService,
      );

      const ingestService = new DeviceIngestService(
        mockTenantDb as TenantDbService,
        anomalyService,
        personMappingService,
        cardService,
        mockAttendanceService as AttendancePublicService,
      );

      const deviceMock: any = { id: deviceAId, name: 'Main Gate', location: 'Gate 1' };

      const maliciousDto: any = {
        events: [
          {
            personId: '1001',
            time: new Date().toISOString(),
            direction: 'IN',
            fingerprintTemplate: 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=',
          },
        ],
      };

      await expect(ingestService.ingestBatch(tenantA, deviceMock, maliciousDto)).rejects.toThrow(
        /Biometric templates or sensitive raw biometrics are strictly forbidden/i,
      );
    });
  });

  describe('RFID Keyed Hash & Lost Card Flow', () => {
    it('hashes RFID UIDs using keyed pepper and stores no plain UID', () => {
      const cardService = new DeviceCardService(
        mockTenantDb as TenantDbService,
        mockConfigService as ConfigService,
        mockAuditService as AuditService,
      );

      const { cardHash, cardLastFour } = cardService.calculateCardHash('A1B2C3D4E5F6');
      expect(cardHash).toBeDefined();
      expect(cardHash).not.toContain('A1B2C3D4E5F6');
      expect(cardLastFour).toBe('E5F6');
    });

    it('immediately prevents attendance resolution when card is deactivated or lost', async () => {
      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            deviceCardEnrollment: {
              findFirst: vi.fn().mockResolvedValue(null), // Deactivated/lost card returns null
            },
          };
          return fn(tx);
        }),
      };

      const cardService = new DeviceCardService(
        mockTenantDb as TenantDbService,
        mockConfigService as ConfigService,
        mockAuditService as AuditService,
      );

      const resolved = await cardService.resolveCard(tenantA, 'A1B2C3D4E5F6');
      expect(resolved).toBeNull();
    });
  });

  describe('Anomaly Detection Rules (Anti-Passback, Impossible Travel, Future, Unknown Person)', () => {
    it('detects impossible travel between different device locations within 5 minutes', async () => {
      const anomalyService = new DeviceAnomalyService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const now = new Date();
      const mockTx: any = {
        deviceAttendanceEvent: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'evt-prior',
            eventTime: new Date(now.getTime() - 2 * 60 * 1000), // 2 minutes ago
            device: {
              id: 'dev-gate-south',
              name: 'South Gate Terminal',
              location: 'South Campus Gate',
            },
          }),
        },
      };

      const anomalies = await anomalyService.detectAnomalies(mockTx, {
        tenantId: tenantA,
        device: { id: deviceAId, location: 'North Campus Gate', name: 'North Gate' } as any,
        personId: '1001',
        eventTime: now,
        direction: 'IN',
        isResolvedPerson: true,
      });

      expect(anomalies.some((a) => a.anomalyType === DeviceAnomalyType.IMPOSSIBLE_TRAVEL)).toBe(
        true,
      );
    });

    it('detects rapid duplicate punch (anti-passback) within 2 minutes', async () => {
      const anomalyService = new DeviceAnomalyService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const now = new Date();
      const mockTx: any = {
        deviceAttendanceEvent: {
          findFirst: vi.fn().mockResolvedValueOnce({
            id: 'evt-prior',
            eventTime: new Date(now.getTime() - 30 * 1000), // 30 seconds ago on same device
          }),
        },
      };

      const anomalies = await anomalyService.detectAnomalies(mockTx, {
        tenantId: tenantA,
        device: { id: deviceAId, location: 'Main Gate', name: 'Main Gate' } as any,
        personId: '1001',
        eventTime: now,
        direction: 'IN',
        isResolvedPerson: true,
      });

      expect(anomalies.some((a) => a.anomalyType === DeviceAnomalyType.RAPID_DUPLICATE_PUNCH)).toBe(
        true,
      );
    });

    it('flags unmapped/unknown person IDs as anomalies instead of silently ignoring', async () => {
      const anomalyService = new DeviceAnomalyService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const now = new Date();
      const mockTx: any = {
        deviceAttendanceEvent: {
          findFirst: vi.fn().mockResolvedValue(null),
        },
      };

      const anomalies = await anomalyService.detectAnomalies(mockTx, {
        tenantId: tenantA,
        device: { id: deviceAId, location: 'Main Gate', name: 'Main Gate' } as any,
        personId: 'UNKNOWN_999',
        eventTime: now,
        direction: 'IN',
        isResolvedPerson: false,
      });

      expect(anomalies.some((a) => a.anomalyType === DeviceAnomalyType.UNKNOWN_PERSON)).toBe(true);
    });
  });

  describe('Cross-Tenant Device Isolation', () => {
    it('prevents Tenant B from querying or modifying Tenant A devices', async () => {
      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          // Under RLS, tenant B query for tenant A device returns null
          const tx = {
            device: {
              findFirst: vi.fn().mockImplementation(({ where }) => {
                if (where.tenantId === tenantB && where.id === deviceAId) {
                  return null;
                }
                return { id: deviceAId, tenantId: tenantA };
              }),
            },
          };
          return fn(tx);
        }),
      };

      const registry = new DeviceRegistryService(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
        mockAuditService as AuditService,
      );

      await expect(registry.getDevice(tenantB, deviceAId)).rejects.toThrow(/not found/i);
    });
  });

  describe('Audit Fixes: rawBody HMAC, Pepper Enforcement, RFID-Only Ingest & Asia/Dhaka Dates', () => {
    it('DeviceAuthGuard verifies HMAC against exact rawBody Buffer even with non-canonical JSON formatting', async () => {
      mockTenantDb = {
        run: vi.fn(async (_tid, fn: any) => {
          const tx = {
            device: {
              findFirst: vi.fn().mockResolvedValue({
                id: deviceAId,
                tenantId: tenantA,
                status: 'ACTIVE',
                credentialCipher: `encrypted:${rawSecretA}`,
              }),
              update: vi.fn().mockResolvedValue({}),
            },
            deviceNonce: {
              findUnique: vi.fn().mockResolvedValue(null),
              create: vi.fn().mockResolvedValue({ id: 'nonce-raw' }),
            },
          };
          return fn(tx);
        }),
      };

      const guard = new DeviceAuthGuard(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
      );

      const timestamp = new Date().toISOString();
      const nonce = crypto.randomUUID();
      const path = '/api/v1/devices/events';
      // Pretty-printed JSON with extra whitespace that differs from JSON.stringify(parsed)
      const prettyRawBody = `{\n  "events": [ { "rawCardUid": "A1B2C3D4", "direction": "IN", "time": "${timestamp}" } ]\n}`;
      const bodyHash = crypto.createHash('sha256').update(prettyRawBody).digest('hex');
      const sig = crypto
        .createHmac('sha256', rawSecretA)
        .update(`POST\n${path}\n${timestamp}\n${nonce}\n${bodyHash}`)
        .digest('hex');

      const req: any = {
        headers: {
          'x-device-id': deviceAId,
          'x-tenant-id': tenantA,
          'x-timestamp': timestamp,
          'x-nonce': nonce,
          'x-signature': sig,
        },
        method: 'POST',
        originalUrl: path,
        body: JSON.parse(prettyRawBody),
        rawBody: Buffer.from(prettyRawBody, 'utf8'),
      };

      const ok = await guard.canActivate({
        switchToHttp: () => ({ getRequest: () => req }),
      } as any);
      expect(ok).toBe(true);
    });

    it('DeviceCardService fails fast when BLIND_INDEX_KEY is missing (no hardcoded secret fallback)', () => {
      const missingKeyConfig = {
        get: vi.fn(() => undefined),
      } as unknown as ConfigService;

      expect(
        () =>
          new DeviceCardService(
            mockTenantDb as TenantDbService,
            missingKeyConfig,
            mockAuditService as AuditService,
          ),
      ).toThrow(/BLIND_INDEX_KEY/i);
    });

    it('DeviceIngestService accepts RFID-only event without personId, never persists raw UID, and records attendance', async () => {
      const createdEvents: any[] = [];
      const cardService = new DeviceCardService(
        {
          run: vi.fn(async (_tid, fn: any) =>
            fn({
              deviceCardEnrollment: {
                findFirst: vi.fn().mockResolvedValue({
                  id: 'card-enroll-1',
                  targetType: 'STUDENT',
                  studentId: 'stu-101',
                  teacherId: null,
                  status: 'ACTIVE',
                }),
              },
            }),
          ),
        } as unknown as TenantDbService,
        mockConfigService as ConfigService,
        mockAuditService as AuditService,
      );

      const tenantDbForIngest = {
        run: vi.fn(async (_tid, fn: any) =>
          fn({
            deviceAttendanceEvent: {
              findUnique: vi.fn().mockResolvedValue(null),
              findFirst: vi.fn().mockResolvedValue(null),
              create: vi.fn().mockImplementation(async ({ data }) => {
                createdEvents.push(data);
                return { id: 'evt-1', ...data };
              }),
            },
            devicePersonMapping: {
              findUnique: vi.fn(),
            },
            device: {
              update: vi.fn().mockResolvedValue({}),
            },
          }),
        ),
      } as unknown as TenantDbService;

      const anomalyService = new DeviceAnomalyService(
        tenantDbForIngest,
        mockAuditService as AuditService,
      );
      const mappingService = new DevicePersonMappingService(
        tenantDbForIngest,
        mockAuditService as AuditService,
      );

      const ingestService = new DeviceIngestService(
        tenantDbForIngest,
        anomalyService,
        mappingService,
        cardService,
        mockAttendanceService as AttendancePublicService,
      );

      const rawUid = 'E0040150AABBCCDD';
      const result = await ingestService.ingestBatch(
        tenantA,
        { id: deviceAId, name: 'RFID Gate', location: 'Main Gate' } as any,
        {
          events: [
            {
              rawCardUid: rawUid,
              time: new Date().toISOString(),
              direction: 'IN' as any,
              verifyMode: 'CARD',
            },
          ],
        },
      );

      expect(result.processed).toBe(1);
      expect(result.attendanceRecorded).toBe(1);
      expect(createdEvents).toHaveLength(1);
      expect(createdEvents[0].personId).toMatch(/^CARD:[0-9a-f]{16}$/);
      expect(createdEvents[0].personId).not.toContain(rawUid);
      expect(JSON.stringify(createdEvents[0])).not.toContain(rawUid);
    });

    it('rejects device event missing both personId and rawCardUid (DTO and service validation)', async () => {
      const dto = plainToInstance(IngestDeviceEventsBatchDto, {
        events: [{ time: new Date().toISOString(), direction: 'IN' }],
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);

      const cardService = new DeviceCardService(
        mockTenantDb as TenantDbService,
        mockConfigService as ConfigService,
        mockAuditService as AuditService,
      );
      const ingestService = new DeviceIngestService(
        mockTenantDb as TenantDbService,
        {} as any,
        {} as any,
        cardService,
      );

      await expect(
        ingestService.ingestBatch(
          tenantA,
          { id: deviceAId, name: 'Gate 1', location: 'Gate 1' } as any,
          { events: [{ time: new Date().toISOString(), direction: 'IN' as any }] },
        ),
      ).rejects.toThrow(/must include at least personId or rawCardUid/i);
    });

    it('AttendancePublicServiceImpl maps early-morning Asia/Dhaka punches (05:30 BST) to the local Dhaka calendar date', async () => {
      const checkWorkingDaySpy = vi.fn().mockResolvedValue({ isWorkingDay: true });
      const isLockedSpy = vi.fn().mockResolvedValue(false);
      let recordedDate: Date | null = null;

      const attendanceTenantDb = {
        run: vi.fn(async (_tid, fn: any) =>
          fn({
            student: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'stu-1',
                currentSectionId: 'sec-1',
              }),
            },
            studentAttendanceRecord: {
              findUnique: vi.fn().mockResolvedValue(null),
              create: vi.fn().mockImplementation(async ({ data }) => {
                recordedDate = data.date;
                return { id: 'att-dhaka-1', ...data };
              }),
            },
          }),
        ),
      } as unknown as TenantDbService;

      const attendancePublic = new AttendancePublicServiceImpl(
        {} as any,
        { checkDateWorkingDay: checkWorkingDaySpy } as any,
        { isDateLocked: isLockedSpy } as any,
        attendanceTenantDb,
      );

      // 2026-12-18T23:30:00.000Z === 2026-12-19 05:30:00 Asia/Dhaka (UTC+6)
      const res = await attendancePublic.recordDeviceAttendance(tenantA, {
        personType: 'STUDENT',
        personId: 'stu-1',
        eventTime: new Date('2026-12-18T23:30:00.000Z'),
        direction: 'IN',
        deviceId: deviceAId,
      });

      expect(res.success).toBe(true);
      expect(res.action).toBe('RECORDED');
      expect(checkWorkingDaySpy).toHaveBeenCalledWith(tenantA, '2026-12-19');
      expect((recordedDate as unknown as Date).toISOString()).toBe('2026-12-19T00:00:00.000Z');
    });
  });
});
