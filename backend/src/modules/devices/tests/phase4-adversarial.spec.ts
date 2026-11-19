import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

// Domain Services & Guards
import { DeviceAuthGuard } from '../guards/device-auth.guard.js';
import { DeviceIngestService } from '../services/device-ingest.service.js';
import { EmployeeLoanService } from '../../payroll/services/employee-loan.service.js';
import { PayrollRunService } from '../../payroll/services/payroll-run.service.js';
import { LibraryCirculationService } from '../../library/services/library-circulation.service.js';
import { TransportLiveTrackingService } from '../../transport/services/transport-live-tracking.service.js';
import { TransportTrackerService } from '../../transport/services/transport-tracker.service.js';
import { TransportRetentionService } from '../../transport/services/transport-retention.service.js';
import { CanteenPosService } from '../../canteen/services/canteen-pos.service.js';
import { InventoryStockService } from '../../inventory/services/inventory-stock.service.js';
import { sanitizeCmsRichText } from '../../cms/utils/html-sanitizer.js';
import { CmsDomainService } from '../../cms/services/cms-domain.service.js';
import { CmsPublicService } from '../../cms/services/cms-public.service.js';
import { CustomDomainStatus } from '../../cms/cms.types.js';

// Bridge Agent Local Encrypted Queue
import { EncryptedQueue } from '../../../../../bridge-agent/src/queue/encrypted-queue.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

describe('Phase 4 Adversarial Security & Regression Suite', () => {
  const tenantA = '11111111-1111-1111-1111-111111111111';
  const tenantB = '22222222-2222-2222-2222-222222222222';
  const validDeviceId = '33333333-3333-3333-3333-333333333333';

  const teacherPrincipal: AuthenticatedPrincipal = {
    userId: 'usr-teacher-1',
    tenantId: tenantA,
    role: 'TEACHER',
  };

  const guardianPrincipal: AuthenticatedPrincipal = {
    userId: 'usr-guardian-1',
    tenantId: tenantA,
    role: 'GUARDIAN',
  };

  const financePrincipal: AuthenticatedPrincipal = {
    userId: 'usr-accountant-1',
    tenantId: tenantA,
    role: 'ACCOUNTANT',
  };

  const adminPrincipal: AuthenticatedPrincipal = {
    userId: 'usr-admin-1',
    tenantId: tenantA,
    role: 'ADMIN',
  };

  // ============================================================================
  // 1. Devices & Bridge-Agent: Auth, Tamper Evidence & Biometrics
  // ============================================================================
  describe('1. Devices & Bridge-Agent Hardware Security', () => {
    it('DeviceAuthGuard: rejects invalid HMAC signature WITHOUT burning nonce or updating lastSeenAt', async () => {
      const mockTx = {
        device: {
          findFirst: vi.fn().mockResolvedValue({
            id: validDeviceId,
            tenantId: tenantA,
            status: 'ACTIVE',
            credentialCipher: 'dummy-cipher',
          }),
          update: vi.fn(),
        },
        deviceNonce: {
          findUnique: vi.fn(),
          create: vi.fn(),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_, fn) => fn(mockTx)),
      };

      const mockCipher = {
        decrypt: vi.fn().mockReturnValue('super-secret-key-32-chars-long!'),
      };

      const guard = new DeviceAuthGuard(mockTenantDb as any, mockCipher as any);

      const fakeContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            headers: {
              'x-device-id': validDeviceId,
              'x-tenant-id': tenantA,
              'x-timestamp': Date.now().toString(),
              'x-nonce': 'nonce-12345',
              'x-signature': '0000000000000000000000000000000000000000000000000000000000000000',
            },
            method: 'POST',
            url: '/devices/events',
            body: { events: [] },
          }),
        }),
      };

      await expect(guard.canActivate(fakeContext as any)).rejects.toThrow(
        new UnauthorizedException('Invalid device signature'),
      );

      // Verify that nonce was NOT recorded and lastSeenAt was NOT updated
      expect(mockTx.deviceNonce.create).not.toHaveBeenCalled();
      expect(mockTx.device.update).not.toHaveBeenCalled();
    });

    it('DeviceIngestService: strictly rejects payloads containing sensitive biometric fields', async () => {
      const service = new DeviceIngestService({} as any, {} as any, {} as any, {} as any);

      const maliciousBatch: any = {
        events: [
          {
            personId: '1001',
            time: new Date().toISOString(),
            direction: 'IN',
            fingerprint_template: 'SGVsbG8gV29ybGQ=', // FORBIDDEN!
          },
        ],
      };

      await expect(
        service.ingestBatch(tenantA, { id: validDeviceId, name: 'Gate 1' } as any, maliciousBatch),
      ).rejects.toThrow(
        new BadRequestException(
          'Biometric templates or sensitive raw biometrics are strictly forbidden from cloud ingestion: field "fingerprint_template" detected',
        ),
      );
    });

    it('Bridge-Agent EncryptedQueue: detects tampered ciphertext via AES-256-GCM auth tag and quarantines it', async () => {
      const tempQueueDir = path.join(os.tmpdir(), `test-queue-${Date.now()}-${Math.random()}`);
      fs.mkdirSync(tempQueueDir, { recursive: true });

      try {
        const queue = new EncryptedQueue({
          queueDir: tempQueueDir,
          encryptionPassphrase: 'a-very-strong-passphrase-at-least-16-chars',
        });

        // Enqueue valid event
        const id = await queue.enqueue({
          deviceId: validDeviceId,
          personId: '1001',
          time: new Date(),
          direction: 'IN',
          verifyMode: 'CARD',
        });

        const filePath = path.join(tempQueueDir, `${id}.queue`);
        expect(fs.existsSync(filePath)).toBe(true);

        // Tamper with ciphertext in the file
        const raw = fs.readFileSync(filePath, 'utf8');
        const bundle = JSON.parse(raw);
        bundle.ciphertext = 'deadbeef' + bundle.ciphertext.slice(8);
        fs.writeFileSync(filePath, JSON.stringify(bundle), 'utf8');

        // Peek batch: should catch tampering, quarantine corrupt file, and not throw unhandled error
        const items = await queue.peekBatch(10);
        expect(items.length).toBe(0);

        // Corrupted file moved to quarantine
        const quarantineDir = path.join(tempQueueDir, 'quarantine');
        const quarantinedFiles = fs.readdirSync(quarantineDir);
        expect(quarantinedFiles.some((f) => f.includes(`${id}.queue.corrupt`))).toBe(true);
      } finally {
        fs.rmSync(tempQueueDir, { recursive: true, force: true });
      }
    });
  });

  // ============================================================================
  // 2. Payroll: IDOR, Two-Person Separation & Access Logging
  // ============================================================================
  describe('2. Payroll Authorization & Two-Person Rule Enforcement', () => {
    it('EmployeeLoanService: blocks teacher from viewing another teacher loans (IDOR)', async () => {
      const targetTeacherId = 'teacher-target-uuid';
      const mockTx = {
        teacher: {
          findFirst: vi.fn().mockResolvedValue({
            id: targetTeacherId,
            userId: 'usr-target-other-teacher',
            tenantId: tenantA,
          }),
        },
        salaryViewLog: {
          create: vi.fn(),
        },
        employeeLoan: {
          findMany: vi.fn(),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_, fn) => fn(mockTx)),
      };

      const service = new EmployeeLoanService(mockTenantDb as any, {} as any);

      // Caller is usr-teacher-1, target teacher userId is usr-target-other-teacher
      await expect(
        service.listTeacherLoans(tenantA, targetTeacherId, teacherPrincipal),
      ).rejects.toThrow(
        new ForbiddenException(
          'Access denied: You are not authorized to view loan records for this employee',
        ),
      );

      expect(mockTx.employeeLoan.findMany).not.toHaveBeenCalled();
    });

    it('EmployeeLoanService: allows finance staff to view loans and logs access', async () => {
      const targetTeacherId = 'teacher-target-uuid';
      const mockTx = {
        teacher: {
          findFirst: vi.fn().mockResolvedValue({
            id: targetTeacherId,
            userId: 'usr-target-other-teacher',
            tenantId: tenantA,
          }),
        },
        salaryViewLog: {
          create: vi.fn().mockResolvedValue({ id: 'log-1' }),
        },
        employeeLoan: {
          findMany: vi.fn().mockResolvedValue([{ id: 'loan-1', principalAmount: 50000n }]),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_, fn) => fn(mockTx)),
      };

      const service = new EmployeeLoanService(mockTenantDb as any, {} as any);

      const loans = await service.listTeacherLoans(tenantA, targetTeacherId, financePrincipal);
      expect(loans.length).toBe(1);
      expect(mockTx.salaryViewLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenantId: tenantA,
          viewerUserId: financePrincipal.userId,
          targetTeacherId,
          action: 'VIEW_EMPLOYEE_LOANS',
        }),
      });
    });

    it('PayrollRunService.finalizeRun: blocks preparer from finalizing their own payroll run (Two-Person Rule)', async () => {
      const mockTx = {
        payrollRun: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'run-1',
            tenantId: tenantA,
            status: 'APPROVED',
            preparerId: financePrincipal.userId, // Same as principal!
            items: [],
          }),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_, fn) => fn(mockTx)),
      };

      const service = new PayrollRunService(mockTenantDb as any, {} as any, {} as any, {} as any);

      await expect(service.finalizeRun(tenantA, 'run-1', financePrincipal)).rejects.toThrow(
        new BadRequestException(
          'Two-person rule violation: The preparer of a payroll run cannot finalize their own run. An independent administrative reviewer is required.',
        ),
      );
    });
  });

  // ============================================================================
  // 3. Library: Concurrency Races & Member Loan Limits
  // ============================================================================
  describe('3. Library Concurrency Race Defenses', () => {
    it('LibraryCirculationService: atomically blocks issuing when member reached maxBooksAllowed', async () => {
      const mockTx = {
        libraryMember: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'mem-1',
            tenantId: tenantA,
            status: 'ACTIVE',
            cardNumber: 'LIB-001',
            issuedBooksCount: 2,
            maxBooksAllowed: 2,
            issueDurationDays: 14,
          }),
          // Atomic conditional increment returns count: 0 if condition fails
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
        libraryCopy: {
          updateMany: vi.fn(),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_, fn) => fn(mockTx)),
      };

      const service = new LibraryCirculationService(mockTenantDb as any, {} as any);

      await expect(
        service.issueBook(tenantA, { memberId: 'mem-1', copyId: 'copy-1' }, adminPrincipal),
      ).rejects.toThrow(
        new BadRequestException(
          'Member LIB-001 has reached the maximum allowed limit of 2 issued books',
        ),
      );

      // Copy should NOT be marked issued if member limit check failed
      expect(mockTx.libraryCopy.updateMany).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // 4. Transport: Child Location Privacy & GPS Sanity
  // ============================================================================
  describe('4. Transport Child Location Privacy & GPS Invariants', () => {
    it('TransportLiveTrackingService: blocks unauthorized non-guardian users from tracking student bus', async () => {
      const studentTargetId = 'stu-minor-1';
      const mockTx = {
        student: {
          findUnique: vi.fn().mockResolvedValue({
            id: studentTargetId,
            userId: 'usr-other-child',
            nameBn: 'ছাত্র ১',
          }),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_, fn) => fn(mockTx)),
      };

      const service = new TransportLiveTrackingService(mockTenantDb as any);

      // A teacher or unrelated user attempting to track student bus
      await expect(
        service.getChildLiveTracking(tenantA, studentTargetId, teacherPrincipal),
      ).rejects.toThrow(
        new ForbiddenException('Access denied: You are not authorized to track this student.'),
      );
    });

    it('TransportLiveTrackingService: immediately hides live coordinates once child has ALIGHTED', async () => {
      const studentTargetId = 'stu-minor-1';
      const mockTx = {
        student: {
          findUnique: vi.fn().mockResolvedValue({
            id: studentTargetId,
            userId: 'usr-minor-1',
            nameBn: 'সোহাগ',
          }),
        },
        studentGuardian: {
          findFirst: vi.fn().mockResolvedValue({ id: 'rel-1' }),
        },
        transportStudentAssignment: {
          findFirst: vi.fn().mockResolvedValue({
            routeId: 'route-1',
            route: { name: 'Route A' },
            pickupStop: { name: 'Stop A', pickupTime: '07:30' },
          }),
        },
        transportTrip: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'trip-1',
            status: 'IN_PROGRESS',
            tripType: 'MORNING_PICKUP',
            currentLatitude: '23.8103',
            currentLongitude: '90.4125',
          }),
        },
        transportAttendance: {
          findFirst: vi.fn().mockResolvedValue({
            eventType: 'ALIGHTED',
            eventTime: new Date(),
            stop: { name: 'School Gate' },
          }),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_, fn) => fn(mockTx)),
      };

      const service = new TransportLiveTrackingService(mockTenantDb as any);

      const result = await service.getChildLiveTracking(
        tenantA,
        studentTargetId,
        guardianPrincipal,
      );

      // Coordinates MUST be omitted
      expect(result.trackingActive).toBe(false);
      expect(result.status).toBe('ALIGHTED');
      expect((result as any).currentLatitude).toBeUndefined();
      expect((result as any).currentLongitude).toBeUndefined();
      expect(result.message).toContain('Child has safely alighted');
    });

    it('TransportTrackerService: rejects Null Island (0,0) and speeds > 140 km/h', async () => {
      const mockTx = {
        transportTracker: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'tracker-1',
            status: 'ACTIVE',
            vehicleId: 'veh-1',
            vehicle: { registrationNumber: 'DHK-11-2222' },
          }),
        },
        transportConfig: {
          findUnique: vi.fn().mockResolvedValue({ maxSpeedKmh: 60 }),
        },
        transportTrip: {
          findFirst: vi.fn().mockResolvedValue(null),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_, fn) => fn(mockTx)),
      };

      const service = new TransportTrackerService(mockTenantDb as any, {} as any, {} as any);

      // 1. Null Island
      await expect(
        service.ingestGpsPoints(tenantA, 'tracker-1', {
          points: [
            { latitude: 0.0, longitude: 0.0, speedKmh: 40, recordedAt: new Date().toISOString() },
          ],
        }),
      ).rejects.toThrow(
        new BadRequestException('Invalid GPS point: Null Island (0,0) coordinates rejected'),
      );

      // 2. Impossible Speed (150 km/h)
      await expect(
        service.ingestGpsPoints(tenantA, 'tracker-1', {
          points: [
            {
              latitude: 23.81,
              longitude: 90.41,
              speedKmh: 150,
              recordedAt: new Date().toISOString(),
            },
          ],
        }),
      ).rejects.toThrow(
        new BadRequestException('Impossible speed (150 km/h) detected for transport vehicle'),
      );
    });

    it('TransportRetentionService: purges historical trails older than retention limit', async () => {
      const mockTx = {
        transportConfig: {
          findUnique: vi.fn().mockResolvedValue({ trailRetentionDays: 7 }),
        },
        transportLocationTrail: {
          deleteMany: vi.fn().mockResolvedValue({ count: 1420 }),
        },
        transportTrackerNonce: {
          deleteMany: vi.fn().mockResolvedValue({ count: 85 }),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_, fn) => fn(mockTx)),
      };

      const service = new TransportRetentionService(mockTenantDb as any, {} as any);
      const cleanResult = await service.cleanOldTrails(tenantA);

      expect(cleanResult.deletedTrailsCount).toBe(1420);
      expect(cleanResult.deletedNoncesCount).toBe(85);
      expect(mockTx.transportLocationTrail.deleteMany).toHaveBeenCalled();
    });
  });

  // ============================================================================
  // 5. Canteen & Inventory: Double-Spend Races & Stock Concurrency
  // ============================================================================
  describe('5. Canteen Wallet & Inventory Stock Invariants', () => {
    it('CanteenPosService.processSale: locks wallet row and rejects negative balance after deduction', async () => {
      const mockTx = {
        canteenWallet: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'wallet-1',
            status: 'ACTIVE',
            dailySpendingLimitMinorUnits: null,
          }),
          update: vi.fn().mockResolvedValue({ id: 'wallet-1' }),
        },
        canteenMenuItem: {
          findMany: vi
            .fn()
            .mockResolvedValue([
              { id: 'item-1', name: 'Singara', priceMinorUnits: 2000n, isAvailable: true },
            ]),
        },
        canteenWalletLedger: {
          aggregate: vi
            .fn()
            // 1st call: check balance (1000 poisha < 2000 poisha required)
            .mockResolvedValueOnce({ _sum: { amountMinorUnits: 1000n } }),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_, fn) => fn(mockTx)),
      };

      const service = new CanteenPosService(mockTenantDb as any, {} as any);

      await expect(
        service.processSale(
          tenantA,
          {
            paymentMethod: 'WALLET_RFID' as any,
            walletId: 'wallet-1',
            items: [{ menuItemId: 'item-1', quantity: 1 }],
          },
          financePrincipal,
        ),
      ).rejects.toThrow(
        new BadRequestException(
          'Insufficient wallet balance. Required: 2000 poisha, Available: 1000 poisha.',
        ),
      );

      // Verify row lock on canteenWallet was acquired
      expect(mockTx.canteenWallet.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId_id: { tenantId: tenantA, id: 'wallet-1' } },
        }),
      );
    });

    it('CanteenPosService.reconcileOfflineBatch: flags conflict on cumulative offline daily limit bypass', async () => {
      const mockTx = {
        canteenSale: {
          findUnique: vi.fn().mockResolvedValue(null),
          aggregate: vi.fn().mockResolvedValue({
            // Prior offline spending today was 15,000 poisha
            _sum: { totalAmountMinorUnits: 15000n },
          }),
          create: vi.fn().mockImplementation(({ data }) => ({ id: 'sale-1', ...data })),
        },
        canteenWallet: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'wallet-1',
            offlineDailyLimitMinorUnits: 20000n, // 200 BDT limit
          }),
          update: vi.fn(),
        },
        canteenWalletLedger: {
          aggregate: vi.fn().mockResolvedValue({ _sum: { amountMinorUnits: 30000n } }),
          create: vi.fn(),
        },
        canteenMenuItem: {
          findMany: vi.fn().mockResolvedValue([]),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_, fn) => fn(mockTx)),
      };

      const service = new CanteenPosService(mockTenantDb as any, {} as any);

      // Attempting to sync an offline sale of 8,000 poisha.
      // Individual sale (8,000) <= 20,000, BUT cumulative (15,000 + 8,000 = 23,000) > 20,000!
      const syncResult = await service.reconcileOfflineBatch(
        tenantA,
        {
          sales: [
            {
              offlineSyncId: 'sync-batch-001',
              clientTimestamp: new Date().toISOString(),
              cardUidHash: 'hash-abc',
              totalAmountMinorUnits: 8000,
              items: [{ menuItemId: 'item-1', quantity: 1 }],
            },
          ],
        },
        financePrincipal,
      );

      expect(syncResult.conflictedCount).toBe(1);
      expect(mockTx.canteenSale.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            hasConflict: true,
            conflictNotes: expect.stringContaining('Exceeded offline daily limit (cumulative:'),
          }),
        }),
      );
    });

    it('InventoryStockService.recordStockOut: prevents negative stock via conditional decrement', async () => {
      const mockTx = {
        inventoryStoreStock: {
          // Conditional decrement returns count: 0 when quantityOnHand < requested
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_, fn) => fn(mockTx)),
      };

      const service = new InventoryStockService(mockTenantDb as any, {} as any);

      await expect(
        service.recordStockOut(
          tenantA,
          { storeId: 'store-1', itemId: 'item-1', quantity: 50, reason: 'Test' },
          adminPrincipal,
        ),
      ).rejects.toThrow(
        new BadRequestException(
          'Insufficient stock on hand: cannot fulfill requested stock deduction.',
        ),
      );
    });
  });

  // ============================================================================
  // 6. CMS: XSS, Domain Squatting & Public Data Exposure
  // ============================================================================
  describe('6. CMS Stored XSS, Domain Squatting & Public Isolation', () => {
    it('sanitizeCmsRichText: neutralizes injected placeholder token and strips script execution', () => {
      // Direct token injection exploit attempt
      const maliciousPayload =
        '###SAFE_IFRAME_src%3D%22javascript%3Aalert(1)%22%20onload%3D%22alert(document.domain)%22###';

      const sanitized = sanitizeCmsRichText(maliciousPayload);

      // Must NOT contain iframe or javascript execution
      expect(sanitized).not.toContain('<iframe');
      expect(sanitized).not.toContain('javascript:');
      expect(sanitized).not.toContain('onload');
    });

    it('sanitizeCmsRichText: strips nested tags, event handlers, and restricts iframes to allowlist', () => {
      const xssInput = `
        <p>Welcome to our school!</p>
        <scr<script>ipt>alert('xss')</script>
        <img src="x" onerror="alert(1)" />
        <a href="javascript:alert(2)">Click me</a>
        <iframe src="https://evil.com/phish"></iframe>
        <iframe src="https://www.google.com/maps/embed?pb=123" width="600" height="450"></iframe>
      `;

      const sanitized = sanitizeCmsRichText(xssInput);

      expect(sanitized).not.toContain('<script');
      expect(sanitized).not.toContain('onerror');
      expect(sanitized).not.toContain('javascript:');
      expect(sanitized).not.toContain('https://evil.com');
      // Legitimate map iframe allowed with restricted sandbox
      expect(sanitized).toContain('https://www.google.com/maps/embed');
      expect(sanitized).toContain('sandbox="allow-scripts');
    });

    it('CmsDomainService.registerDomain: allows real owner to claim squatted unverified domain', async () => {
      const targetDomain = 'school-a.edu.bd';
      const mockTx = {
        cmsCustomDomain: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'domain-squatted-uuid',
            domain: targetDomain,
            tenantId: tenantB, // Squatted by Tenant B!
            verificationStatus: CustomDomainStatus.PENDING, // Never verified!
            isActive: false,
          }),
          update: vi.fn().mockImplementation(({ data }) => ({
            id: 'domain-squatted-uuid',
            domain: targetDomain,
            ...data,
          })),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_, fn) => fn(mockTx)),
      };

      const service = new CmsDomainService(mockTenantDb as any);

      // Tenant A claims their legitimate domain
      const result = await service.registerDomain(tenantA, targetDomain);

      expect(result.tenantId).toBe(tenantA);
      expect(result.verificationStatus).toBe(CustomDomainStatus.PENDING);
      expect(mockTx.cmsCustomDomain.update).toHaveBeenCalled();
    });

    it('CmsPublicService.listPublicNotices: strictly excludes internal notices', async () => {
      const mockTx = {
        notice: {
          findMany: vi.fn().mockImplementation(({ where }) => {
            // Verify query filter strictly includes isPublic: true
            expect(where.isPublic).toBe(true);
            expect(where.status).toBe('PUBLISHED');
            return [
              { id: 'not-1', title: 'Public Holiday Notice', isPublic: true, attachments: [] },
            ];
          }),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_, fn) => fn(mockTx)),
      };

      const mockCache = {
        get: vi.fn().mockReturnValue(null),
        set: vi.fn(),
      };

      const service = new CmsPublicService(
        mockTenantDb as any,
        {} as any,
        {} as any,
        mockCache as any,
      );

      const notices = await service.listPublicNotices(tenantA);
      expect(notices.length).toBe(1);
      expect(notices[0]!.title).toBe('Public Holiday Notice');
    });
  });
});
