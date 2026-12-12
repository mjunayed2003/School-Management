import { describe, expect, it, vi } from 'vitest';
import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TransportLiveTrackingService } from '../services/transport-live-tracking.service.js';
import { TransportTrackerService } from '../services/transport-tracker.service.js';
import { TransportRetentionService } from '../services/transport-retention.service.js';
import { TransportTripService } from '../services/transport-trip.service.js';
import { TransportFleetService } from '../services/transport-fleet.service.js';
import { TransportTrackerAuthGuard } from '../guards/transport-tracker-auth.guard.js';
import { TransportPermissionGuard } from '../guards/transport-permission.guard.js';
import { serializeTransportPayload } from '../transport-serializer.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { CipherService } from '../../../core/security/cipher.service.js';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

describe('Transport Module Security & Privacy Tests', () => {
  const tenantA = '11111111-1111-1111-1111-111111111111';
  const tenantB = '22222222-2222-2222-2222-222222222222';
  const guardianUserA = '33333333-3333-3333-3333-333333333333';
  const student1Id = '55555555-5555-5555-5555-555555555555';
  const student2Id = '66666666-6666-6666-6666-666666666666';

  const mockAuditService: Partial<AuditService> = {
    log: vi.fn().mockResolvedValue(undefined),
  };

  const mockCipherService: Partial<CipherService> = {
    encrypt: vi.fn((text: string) => `cipher:${text}`),
    decrypt: vi.fn((cipher: string) => cipher.replace(/^cipher:/, '')),
  };

  // ==========================================================================
  // 1. Guardian Privacy: Child Bus Isolation & IDOR Protection
  // ==========================================================================

  describe('Guardian Child Live Tracking Privacy', () => {
    it('strictly forbids a guardian from tracking another student who is not their child', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            studentGuardian: {
              findFirst: vi.fn().mockResolvedValue(null), // Guardian A is NOT related to Student 2
            },
          };
          return fn(tx);
        }),
      };

      const trackingService = new TransportLiveTrackingService(mockTenantDb as TenantDbService);

      const principal: AuthenticatedPrincipal = {
        userId: guardianUserA,
        tenantId: tenantA,
        role: 'GUARDIAN',
      };

      await expect(
        trackingService.getChildLiveTracking(tenantA, student2Id, principal),
      ).rejects.toThrow(ForbiddenException);
    });

    it('returns trackingActive=false when the bus trip is NOT active (e.g. SCHEDULED or COMPLETED)', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            studentGuardian: {
              findFirst: vi.fn().mockResolvedValue({ id: 'rel-1', guardianId: 'g-1' }),
            },
            student: {
              findUnique: vi.fn().mockResolvedValue({ id: student1Id, nameEn: 'Rahim' }),
            },
            transportStudentAssignment: {
              findFirst: vi.fn().mockResolvedValue({
                routeId: 'route-1',
                pickupStop: { name: 'Mirpur 10' },
                route: { name: 'Mirpur Route' },
              }),
            },
            transportTrip: {
              findFirst: vi.fn().mockResolvedValue(null), // No trip IN_PROGRESS
            },
          };
          return fn(tx);
        }),
      };

      const trackingService = new TransportLiveTrackingService(mockTenantDb as TenantDbService);

      const principal: AuthenticatedPrincipal = {
        userId: guardianUserA,
        tenantId: tenantA,
        role: 'GUARDIAN',
      };

      const result = await trackingService.getChildLiveTracking(tenantA, student1Id, principal);
      expect(result.trackingActive).toBe(false);
      expect(result.status).toBe('NOT_STARTED');
      expect(result.currentLatitude).toBeUndefined();
      expect(result.currentLongitude).toBeUndefined();
    });

    it('suppresses live bus coordinates once the child has alighted from the bus', async () => {
      const alightedTime = new Date();
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            studentGuardian: {
              findFirst: vi.fn().mockResolvedValue({ id: 'rel-1', guardianId: 'g-1' }),
            },
            student: {
              findUnique: vi.fn().mockResolvedValue({ id: student1Id, nameEn: 'Rahim' }),
            },
            transportStudentAssignment: {
              findFirst: vi.fn().mockResolvedValue({
                routeId: 'route-1',
                pickupStop: { name: 'Mirpur 10' },
                route: { name: 'Mirpur Route' },
              }),
            },
            transportTrip: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'trip-1',
                status: 'IN_PROGRESS',
                currentLatitude: 23.8041,
                currentLongitude: 90.3667,
                currentSpeedKmh: 40,
                vehicle: { registrationNumber: 'DHK-CHA-1122' },
                driver: { name: 'Driver Ali', phone: '01711000000' },
              }),
            },
            transportAttendance: {
              findFirst: vi.fn().mockResolvedValue({
                eventType: 'ALIGHTED',
                eventTime: alightedTime,
                stop: { name: 'School Main Gate' },
              }),
            },
          };
          return fn(tx);
        }),
      };

      const trackingService = new TransportLiveTrackingService(mockTenantDb as TenantDbService);

      const principal: AuthenticatedPrincipal = {
        userId: guardianUserA,
        tenantId: tenantA,
        role: 'GUARDIAN',
      };

      const result = await trackingService.getChildLiveTracking(tenantA, student1Id, principal);

      expect(result.trackingActive).toBe(false);
      expect(result.status).toBe('ALIGHTED');
      expect(result.alightedAt).toBe(alightedTime);
      expect(result.currentLatitude).toBeUndefined();
      expect(result.currentLongitude).toBeUndefined();
      expect(result.message).toContain('safely alighted');
    });

    it('delivers live coordinates only while trip is active and child is en-route', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            studentGuardian: {
              findFirst: vi.fn().mockResolvedValue({ id: 'rel-1', guardianId: 'g-1' }),
            },
            student: {
              findUnique: vi.fn().mockResolvedValue({ id: student1Id, nameEn: 'Rahim' }),
            },
            transportStudentAssignment: {
              findFirst: vi.fn().mockResolvedValue({
                routeId: 'route-1',
                pickupStop: { name: 'Mirpur 10', pickupTime: '07:15 AM' },
                dropStop: { name: 'Mirpur 10', dropTime: '02:30 PM' },
                route: { name: 'Mirpur Route' },
              }),
            },
            transportTrip: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'trip-1',
                status: 'IN_PROGRESS',
                tripType: 'MORNING_PICKUP',
                currentLatitude: 23.8041,
                currentLongitude: 90.3667,
                currentSpeedKmh: 35.5,
                lastPingAt: new Date(),
                vehicle: { registrationNumber: 'DHK-CHA-1122' },
                driver: { name: 'Driver Ali', phone: '01711000000' },
              }),
            },
            transportAttendance: {
              findFirst: vi.fn().mockResolvedValue({
                eventType: 'BOARDED',
                eventTime: new Date(),
                stop: { name: 'Mirpur 10' },
              }),
            },
          };
          return fn(tx);
        }),
      };

      const trackingService = new TransportLiveTrackingService(mockTenantDb as TenantDbService);

      const principal: AuthenticatedPrincipal = {
        userId: guardianUserA,
        tenantId: tenantA,
        role: 'GUARDIAN',
      };

      const result = await trackingService.getChildLiveTracking(tenantA, student1Id, principal);

      expect(result.trackingActive).toBe(true);
      expect(result.status).toBe('EN_ROUTE');
      expect(result.currentLatitude).toBe(23.8041);
      expect(result.currentLongitude).toBe(90.3667);
      expect(result.busRegistrationNumber).toBe('DHK-CHA-1122');
      expect(result.driverName).toBe('Driver Ali');
    });

    it('strictly forbids guardians from querying historical location trails', async () => {
      const retentionService = new TransportRetentionService(
        {} as TenantDbService,
        mockAuditService as AuditService,
      );

      const principal: AuthenticatedPrincipal = {
        userId: guardianUserA,
        tenantId: tenantA,
        role: 'GUARDIAN',
      };

      await expect(
        retentionService.getHistoricalTrail(tenantA, 'veh-1', new Date(), new Date(), principal),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ==========================================================================
  // 2. Hardware GPS Tracker Security (HMAC, Skew, Replay)
  // ==========================================================================

  describe('TransportTrackerAuthGuard & Hardware Authentication', () => {
    it('rejects tracker requests with missing signature or authentication headers', async () => {
      const guard = new TransportTrackerAuthGuard(
        {} as TenantDbService,
        mockCipherService as CipherService,
      );

      const mockContext: any = {
        switchToHttp: () => ({
          getRequest: () => ({
            headers: {},
          }),
        }),
      };

      await expect(guard.canActivate(mockContext)).rejects.toThrow(UnauthorizedException);
    });

    it('rejects tracker requests with timestamp skew exceeding 5 minutes', async () => {
      const guard = new TransportTrackerAuthGuard(
        {} as TenantDbService,
        mockCipherService as CipherService,
      );

      const staleTimestamp = (Date.now() - 10 * 60 * 1000).toString(); // 10 minutes ago
      const mockContext: any = {
        switchToHttp: () => ({
          getRequest: () => ({
            headers: {
              'x-device-id': 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
              'x-tenant-id': tenantA,
              'x-timestamp': staleTimestamp,
              'x-nonce': 'nonce-123',
              'x-signature': 'any-sig',
            },
          }),
        }),
      };

      await expect(guard.canActivate(mockContext)).rejects.toThrow(UnauthorizedException);
    });

    it('rejects forged HMAC signatures', async () => {
      const rawSecret = '1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';
      const trackerId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            transportTracker: {
              findUnique: vi.fn().mockResolvedValue({
                id: trackerId,
                tenantId,
                status: 'ACTIVE',
                secretCipher: `cipher:${rawSecret}`,
              }),
            },
          };
          return fn(tx);
        }),
      };

      const guard = new TransportTrackerAuthGuard(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
      );

      const mockContext: any = {
        switchToHttp: () => ({
          getRequest: () => ({
            method: 'POST',
            originalUrl: '/transport/trackers/ingest',
            body: { points: [] },
            headers: {
              'x-device-id': trackerId,
              'x-tenant-id': tenantA,
              'x-timestamp': Date.now().toString(),
              'x-nonce': 'nonce-test',
              'x-signature': 'forged_bad_signature_hash_00000000000000000000000000000000',
            },
          }),
        }),
      };

      await expect(guard.canActivate(mockContext)).rejects.toThrow(UnauthorizedException);
    });
  });

  // ==========================================================================
  // 3. Strict Coordinate & Speed Validation (Sanity & Anti-Spoofing)
  // ==========================================================================

  describe('GPS Ingestion Bounds & Anomaly Defenses', () => {
    it('rejects Null Island (0,0) coordinates', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            transportTracker: {
              findUnique: vi.fn().mockResolvedValue({
                id: 'tracker-1',
                status: 'ACTIVE',
                vehicleId: 'veh-1',
                vehicle: { registrationNumber: 'DHK-CHA-1122' },
              }),
            },
            transportConfig: { findUnique: vi.fn().mockResolvedValue({ maxSpeedKmh: 60 }) },
            transportTrip: { findFirst: vi.fn().mockResolvedValue(null) },
          };
          return fn(tx);
        }),
      };

      const trackerService = new TransportTrackerService(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
        mockAuditService as AuditService,
      );

      await expect(
        trackerService.ingestGpsPoints(tenantA, 'tracker-1', {
          points: [
            {
              latitude: 0.0,
              longitude: 0.0,
              speedKmh: 20,
              recordedAt: new Date().toISOString(),
            },
          ],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects impossible school bus speeds (> 140 km/h)', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            transportTracker: {
              findUnique: vi.fn().mockResolvedValue({
                id: 'tracker-1',
                status: 'ACTIVE',
                vehicleId: 'veh-1',
                vehicle: { registrationNumber: 'DHK-CHA-1122' },
              }),
            },
            transportConfig: { findUnique: vi.fn().mockResolvedValue({ maxSpeedKmh: 60 }) },
            transportTrip: { findFirst: vi.fn().mockResolvedValue(null) },
          };
          return fn(tx);
        }),
      };

      const trackerService = new TransportTrackerService(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
        mockAuditService as AuditService,
      );

      await expect(
        trackerService.ingestGpsPoints(tenantA, 'tracker-1', {
          points: [
            {
              latitude: 23.8103,
              longitude: 90.4125,
              speedKmh: 220, // Impossible supersonic school bus
              recordedAt: new Date().toISOString(),
            },
          ],
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ==========================================================================
  // 4. Retention & Data Minimization
  // ==========================================================================

  describe('Scheduled Retention & Trail Deletion', () => {
    it('deletes location trails older than the configured retention threshold (default 7 days)', async () => {
      let trailsDeletedWhere: any = null;
      let noncesDeletedWhere: any = null;

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            transportConfig: {
              findUnique: vi.fn().mockResolvedValue({ trailRetentionDays: 7 }),
            },
            transportLocationTrail: {
              deleteMany: vi.fn().mockImplementation((args) => {
                trailsDeletedWhere = args.where;
                return { count: 1250 };
              }),
            },
            transportTrackerNonce: {
              deleteMany: vi.fn().mockImplementation((args) => {
                noncesDeletedWhere = args.where;
                return { count: 320 };
              }),
            },
          };
          return fn(tx);
        }),
      };

      const retentionService = new TransportRetentionService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const result = await retentionService.cleanOldTrails(tenantA);

      expect(result.deletedTrailsCount).toBe(1250);
      expect(result.deletedNoncesCount).toBe(320);
      expect(trailsDeletedWhere.tenantId).toBe(tenantA);
      expect(trailsDeletedWhere.recordedAt.lt).toBeInstanceOf(Date);
      expect(noncesDeletedWhere.tenantId).toBe(tenantA);
    });
  });

  // ==========================================================================
  // 5. Driver Privacy & Route Isolation
  // ==========================================================================

  describe('Driver Trip Isolation', () => {
    it('driver cannot start or view trips assigned to a different driver', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            transportTrip: {
              findUnique: vi.fn().mockResolvedValue({
                id: 'trip-1',
                status: 'SCHEDULED',
                driver: { userId: 'driver-other-id' }, // Assigned to another driver
              }),
            },
          };
          return fn(tx);
        }),
      };

      const tripService = new TransportTripService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const driverPrincipal: AuthenticatedPrincipal = {
        userId: 'my-driver-user-id',
        tenantId: tenantA,
        role: 'DRIVER',
      };

      await expect(tripService.startTrip(tenantA, 'trip-1', driverPrincipal)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  // ==========================================================================
  // 6. Cross-Tenant Isolation
  // ==========================================================================

  describe('Cross-Tenant Transport Isolation', () => {
    it('prevents Tenant A from querying or mutating Tenant B trips or location data', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tenantId, fn: any) => {
          // If query runs in Tenant A context, Tenant B's trip will return null
          const tx = {
            transportTrip: {
              findUnique: vi.fn().mockImplementation((args) => {
                if (args.where.tenantId_id.tenantId !== tenantB) {
                  return null;
                }
                return { id: 'trip-tenant-b' };
              }),
            },
          };
          return fn(tx);
        }),
      };

      const tripService = new TransportTripService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const adminPrincipalA: AuthenticatedPrincipal = {
        userId: 'admin-a',
        tenantId: tenantA,
        role: 'ADMIN',
      };

      await expect(
        tripService.getTrip(tenantA, 'trip-tenant-b', adminPrincipalA),
      ).rejects.toThrow();
    });
  });

  // ==========================================================================
  // 7. BigInt Serialization, RBAC Escalation & Staff PII Redaction
  // ==========================================================================

  describe('Transport Serialization, RBAC & PII Controls', () => {
    it('serializes BigInt fee fields and strips internal ciphertext secrets', () => {
      const sanitized = serializeTransportPayload({
        data: [
          {
            id: 'rt-1',
            monthlyFeeMinorUnits: 150000n,
            secretCipher: 'secret-blob',
            nidCipher: 'nid-blob',
          },
        ],
        total: 1,
      });

      expect(() => JSON.stringify(sanitized)).not.toThrow();
      const row = (sanitized.data as Array<Record<string, unknown>>)[0]!;
      expect(row.monthlyFeeMinorUnits).toBe(150000);
      expect(row.secretCipher).toBeUndefined();
      expect(row.nidCipher).toBeUndefined();
    });

    it('redacts sensitive driver NID/license documents when queried by non-managers', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (_tenantId, fn: any) =>
          fn({
            transportStaff: {
              findMany: vi.fn().mockResolvedValue([
                {
                  id: 'st-1',
                  tenantId: tenantA,
                  type: 'DRIVER',
                  name: 'Driver Kamal',
                  phone: '01700000000',
                  nidCipher: 'cipher:1990123456',
                  drivingLicenseCipher: 'cipher:DL-9988',
                  policeVerificationCipher: 'cipher:PV-11',
                  medicalCertificateCipher: null,
                  isActive: true,
                },
              ]),
              count: vi.fn().mockResolvedValue(1),
            },
          }),
        ),
      };

      const fleetService = new TransportFleetService(
        mockTenantDb as TenantDbService,
        mockCipherService as CipherService,
        mockAuditService as AuditService,
      );

      const guardianCaller: AuthenticatedPrincipal = {
        userId: guardianUserA,
        tenantId: tenantA,
        role: 'GUARDIAN',
      };

      const res = await fleetService.listStaff(tenantA, {}, guardianCaller);
      expect(res.data[0]!.nidNumber).toBeNull();
      expect(res.data[0]!.drivingLicenseNumber).toBeNull();
      expect(res.data[0]!.policeVerificationRef).toBeNull();
    });

    it('blocks TEACHER/GUARDIAN privilege escalation on transport.manage and allows OWNER', () => {
      const reflector = {
        getAllAndOverride: vi.fn().mockReturnValue('transport.manage'),
      } as unknown as Reflector;
      const guard = new TransportPermissionGuard(reflector);

      const makeCtx = (principal?: Partial<AuthenticatedPrincipal>) =>
        ({
          getHandler: () => ({}),
          getClass: () => ({}),
          switchToHttp: () => ({
            getRequest: () => ({ user: principal }),
          }),
        }) as unknown as ExecutionContext;

      expect(
        guard.canActivate(makeCtx({ userId: 'own-1', tenantId: tenantA, role: 'OWNER' })),
      ).toBe(true);

      expect(() =>
        guard.canActivate(makeCtx({ userId: guardianUserA, tenantId: tenantA, role: 'GUARDIAN' })),
      ).toThrow(ForbiddenException);

      expect(() =>
        guard.canActivate(makeCtx({ userId: 't-1', tenantId: tenantA, role: 'TEACHER' })),
      ).toThrow(ForbiddenException);
    });
  });
});
