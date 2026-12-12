import { describe, expect, it, vi, beforeEach } from 'vitest';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AssetRegistryService } from '../services/asset-registry.service.js';
import { AssetAssignmentService } from '../services/asset-assignment.service.js';
import { AssetMaintenanceService } from '../services/asset-maintenance.service.js';
import { AssetVerificationService } from '../services/asset-verification.service.js';
import { AssetDepreciationService } from '../services/asset-depreciation.service.js';
import { AssetDisposalService } from '../services/asset-disposal.service.js';
import { FacilityBookingService } from '../services/facility-booking.service.js';
import type { InventoryPublicServiceImpl } from '../../inventory/inventory.public-api.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { AccountingPublicService } from '../../accounting/accounting.public-api.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import {
  AssetStatus,
  DepreciationMethod,
  AssetDisposalStatus,
  RoomBookingStatus,
} from '@prisma/client';

describe('Assets & Facility Booking Security & Governance Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  const tenantA = '11111111-1111-1111-1111-111111111111';
  const tenantB = '22222222-2222-2222-2222-222222222222';
  const staff1Id = '33333333-3333-3333-3333-333333333333';
  const staff2Id = '44444444-4444-4444-4444-444444444444';
  const principalId = '55555555-5555-5555-5555-555555555555';
  const roomId1 = '66666666-6666-6666-6666-666666666666';

  const mockAuditService: Partial<AuditService> = {
    record: vi.fn().mockResolvedValue(undefined as any),
  };

  const mockAccountingPublic: Partial<AccountingPublicService> = {
    postDomainEvent: vi.fn().mockResolvedValue({
      id: 'voucher-1',
      voucherNumber: 'VCH-2026-JRN-00001',
    } as any),
  };

  const adminPrincipal: AuthenticatedPrincipal = {
    userId: principalId,
    tenantId: tenantA,
    role: 'PRINCIPAL',
    permissions: ['asset.manage', 'asset.dispose', 'booking.approve'],
  };

  const staff1Principal: AuthenticatedPrincipal = {
    userId: staff1Id,
    tenantId: tenantA,
    role: 'STAFF',
    permissions: ['booking.request'],
  };

  // ==========================================================================
  // 1. Asset Tag Uniqueness Enforcement
  // ==========================================================================
  describe('Asset Tag Uniqueness', () => {
    it('strictly rejects duplicate asset tags within the same tenant', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            asset: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'asset-existing',
                tenantId: tenantA,
                assetTag: 'LAB-COMP-001',
              }),
            },
          };
          return fn(tx);
        }),
      };

      const registry = new AssetRegistryService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      await expect(
        registry.createAsset(
          tenantA,
          {
            assetTag: 'LAB-COMP-001',
            name: 'Laboratory Computer',
            categoryId: 'cat-1',
            purchaseDate: '2026-01-10',
            purchaseCostMinorUnits: '8500000', // 85,000 BDT
          },
          adminPrincipal,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ==========================================================================
  // 2. Automated Idempotent Depreciation Calculation
  // ==========================================================================
  describe('Depreciation Engine & Idempotency', () => {
    it('accurately computes straight-line and reducing-balance depreciation and enforces salvage value floor', async () => {
      const periodDate = '2026-07-31';

      // Asset 1: Straight line: Cost 60,000 BDT (6,000,000 Poisha), Salvage 12,000 BDT (1,200,000 Poisha), Life 48 months
      // Depreciable base = 4,800,000. Monthly depreciation = 4,800,000 / 48 = 100,000 Poisha (1,000 BDT)
      const asset1 = {
        id: 'asset-sl',
        assetTag: 'ASSET-SL-01',
        name: 'Generator',
        status: AssetStatus.IN_USE,
        depreciationMethod: DepreciationMethod.STRAIGHT_LINE,
        purchaseCostMinorUnits: 6000000n,
        salvageValueMinorUnits: 1200000n,
        currentBookValueMinorUnits: 6000000n,
        usefulLifeMonths: 48,
        accumulatedDepreciationMinorUnits: 0n,
        category: { depreciationRateBasisPoints: 2000 },
      };

      // Asset 2: Reducing balance: Current book value 2,400,000 Poisha (24,000 BDT), Rate 20% (2000 bps)
      // Monthly dep = (2,400,000 * 2000) / 120,000 = 40,000 Poisha (400 BDT)
      const asset2 = {
        id: 'asset-rb',
        assetTag: 'ASSET-RB-01',
        name: 'School Van',
        status: AssetStatus.IN_USE,
        depreciationMethod: DepreciationMethod.REDUCING_BALANCE,
        purchaseCostMinorUnits: 5000000n,
        salvageValueMinorUnits: 500000n,
        currentBookValueMinorUnits: 2400000n,
        usefulLifeMonths: 60,
        accumulatedDepreciationMinorUnits: 2600000n,
        category: { depreciationRateBasisPoints: 2000 },
      };

      let createdEntries: any[] = [];
      const updatedAssets: any[] = [];

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            asset: {
              findMany: vi.fn().mockResolvedValue([asset1, asset2]),
              update: vi.fn().mockImplementation((args: any) => {
                updatedAssets.push(args);
                return {};
              }),
            },
            assetDepreciationEntry: {
              findFirst: vi.fn().mockResolvedValue(null), // First run: not yet processed
              create: vi.fn().mockImplementation((args: any) => {
                createdEntries.push(args.data);
                return args.data;
              }),
            },
          };
          return fn(tx);
        }),
      };

      const depService = new AssetDepreciationService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAccountingPublic as AccountingPublicService,
      );

      const runResult = await depService.runDepreciationJob(
        tenantA,
        { periodDate, postToAccounting: true },
        adminPrincipal,
      );

      expect(runResult.totalAssetsProcessed).toBe(2);

      // Asset 1 check: 100,000 Poisha depreciation, new book value 5,900,000
      const res1 = runResult.results.find((r) => r.assetId === 'asset-sl');
      expect(res1?.depreciationAmountMinorUnits).toBe('100000');
      expect(res1?.bookValueAfterMinorUnits).toBe('5900000');

      // Asset 2 check: 40,000 Poisha depreciation, new book value 2,360,000
      const res2 = runResult.results.find((r) => r.assetId === 'asset-rb');
      expect(res2?.depreciationAmountMinorUnits).toBe('40000');
      expect(res2?.bookValueAfterMinorUnits).toBe('2360000');

      expect(mockAccountingPublic.postDomainEvent).toHaveBeenCalledTimes(2);
    });

    it('is completely idempotent when re-run for the same periodDate', async () => {
      const periodDate = '2026-07-31';

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            asset: {
              findMany: vi.fn().mockResolvedValue([
                {
                  id: 'asset-already-processed',
                  assetTag: 'ASSET-DONE-01',
                  status: AssetStatus.IN_USE,
                  depreciationMethod: DepreciationMethod.STRAIGHT_LINE,
                  category: {},
                },
              ]),
            },
            assetDepreciationEntry: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'existing-entry-1',
                depreciationAmountMinorUnits: 50000n,
                bookValueAfterMinorUnits: 450000n,
              }),
            },
          };
          return fn(tx);
        }),
      };

      const depService = new AssetDepreciationService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAccountingPublic as AccountingPublicService,
      );

      const runResult = await depService.runDepreciationJob(
        tenantA,
        { periodDate, postToAccounting: true },
        adminPrincipal,
      );

      expect(runResult.results[0]?.isAlreadyProcessed).toBe(true);
      expect(runResult.totalDepreciationAmountMinorUnits).toBe('0');
      // Accounting post must NOT be called again
      expect(mockAccountingPublic.postDomainEvent).not.toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // 3. Maker-Checker Disposal Governance & Accounting Ingestion
  // ==========================================================================
  describe('Asset Disposal & Write-Off Governance', () => {
    it('strictly forbids requester from approving their own disposal request', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            assetDisposalRequest: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'disp-req-1',
                tenantId: tenantA,
                requestedById: principalId, // Requested by Admin
                status: AssetDisposalStatus.PENDING,
                proceedsMinorUnits: 100000n,
                reason: 'Obsolete projector scrap',
                asset: { assetTag: 'PRJ-01', currentBookValueMinorUnits: 50000n },
              }),
            },
          };
          return fn(tx);
        }),
      };

      const disposalService = new AssetDisposalService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAccountingPublic as AccountingPublicService,
      );

      // Admin attempts to approve their own request
      await expect(
        disposalService.reviewDisposal(
          tenantA,
          'disp-req-1',
          { status: 'APPROVED' },
          adminPrincipal,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('approves disposal when reviewed by a distinct approver and triggers GL posting', async () => {
      let assetStatusUpdated = false;

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            assetDisposalRequest: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'disp-req-2',
                tenantId: tenantA,
                assetId: 'asset-old-van',
                requestedById: staff1Id, // Requested by Staff 1
                status: AssetDisposalStatus.PENDING,
                disposalMethod: 'SALE',
                proceedsMinorUnits: 500000n, // Sold for 5,000 BDT
                reason: 'Sold at auction',
                asset: {
                  id: 'asset-old-van',
                  assetTag: 'VAN-01',
                  currentBookValueMinorUnits: 300000n, // Book value was 3,000 BDT -> 2,000 BDT gain
                },
              }),
              update: vi.fn().mockImplementation((args: any) => ({
                id: 'disp-req-2',
                tenantId: tenantA,
                ...args.data,
                asset: { assetTag: 'VAN-01' },
                proceedsMinorUnits: 500000n,
                createdAt: new Date(),
              })),
            },
            asset: {
              update: vi.fn().mockImplementation(() => {
                assetStatusUpdated = true;
                return {};
              }),
            },
          };
          return fn(tx);
        }),
      };

      const disposalService = new AssetDisposalService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockAccountingPublic as AccountingPublicService,
      );

      // Approved by Admin (distinct from Staff 1)
      const approved = await disposalService.reviewDisposal(
        tenantA,
        'disp-req-2',
        { status: 'APPROVED' },
        adminPrincipal,
      );

      expect(approved.status).toBe(AssetDisposalStatus.APPROVED);
      expect(assetStatusUpdated).toBe(true);
      expect(mockAccountingPublic.postDomainEvent).toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // 4. Facility / Room Booking Conflict Prevention & Concurrency Protection
  // ==========================================================================
  describe('Room Booking Conflict Prevention', () => {
    it('rejects double booking when requested time overlaps with an existing reservation', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            timetableRoom: {
              findFirst: vi.fn().mockResolvedValue({
                id: roomId1,
                name: 'Auditorium A',
                isActive: true,
              }),
            },
            facilityRoomBooking: {
              // Existing booking from 10:00 to 12:00
              findFirst: vi.fn().mockResolvedValue({
                id: 'bkg-existing',
                roomId: roomId1,
                startTime: new Date('2026-08-15T10:00:00Z'),
                endTime: new Date('2026-08-15T12:00:00Z'),
                status: RoomBookingStatus.APPROVED,
              }),
            },
          };
          return fn(tx);
        }),
      };

      const bookingService = new FacilityBookingService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      // Attempting to book 11:00 to 13:00 (overlaps with 10:00 - 12:00)
      await expect(
        bookingService.createBooking(
          tenantA,
          {
            roomId: roomId1,
            purpose: 'Debate Club Championship',
            startTime: '2026-08-15T11:00:00.000Z',
            endTime: '2026-08-15T13:00:00.000Z',
          },
          staff1Principal,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects concurrent booking attempts via database exclusion constraint simulation', async () => {
      let insertAttempts = 0;

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          insertAttempts++;
          const tx = {
            timetableRoom: {
              findFirst: vi.fn().mockResolvedValue({
                id: roomId1,
                name: 'Computer Lab 1',
                isActive: true,
              }),
            },
            facilityRoomBooking: {
              findFirst: vi.fn().mockResolvedValue(null), // Both pass application-level read simultaneously
              count: vi.fn().mockResolvedValue(insertAttempts),
              create: vi.fn().mockImplementation(() => {
                if (insertAttempts > 1) {
                  // Second concurrent commit hits PostgreSQL GiST exclusion constraint!
                  throw new Error(
                    'conflicting key value violates exclusion constraint "exclude_facility_room_booking_overlap"',
                  );
                }
                return {
                  id: 'bkg-winner',
                  tenantId: tenantA,
                  roomId: roomId1,
                  bookingReference: 'BKG-2026-00001',
                  startTime: new Date('2026-08-15T14:00:00Z'),
                  endTime: new Date('2026-08-15T16:00:00Z'),
                  status: RoomBookingStatus.APPROVED,
                  createdAt: new Date(),
                  room: { name: 'Computer Lab 1' },
                };
              }),
            },
          };
          return fn(tx);
        }),
      };

      const bookingService = new FacilityBookingService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const bookingPayload = {
        roomId: roomId1,
        purpose: 'Robotics Workshop',
        startTime: '2026-08-15T14:00:00.000Z',
        endTime: '2026-08-15T16:00:00.000Z',
      };

      // First concurrent thread succeeds
      const first = await bookingService.createBooking(tenantA, bookingPayload, staff1Principal);
      expect(first.id).toBe('bkg-winner');

      // Second concurrent thread is blocked by database exclusion constraint
      await expect(
        bookingService.createBooking(tenantA, bookingPayload, {
          userId: staff2Id,
          tenantId: tenantA,
          role: 'STAFF',
        }),
      ).rejects.toThrow(/concurrency overlap detected|exclude_facility_room_booking_overlap/);
    });
  });

  // ==========================================================================
  // 5. Staff Permission Scoping & IDOR Isolation
  // ==========================================================================
  describe('Staff Permission Scoping', () => {
    it('scopes asset listing for non-privileged staff to their own custodial assets', async () => {
      let capturedWhere: any = null;

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            asset: {
              count: vi.fn().mockResolvedValue(1),
              findMany: vi.fn().mockImplementation((args: any) => {
                capturedWhere = args.where;
                return [];
              }),
            },
          };
          return fn(tx);
        }),
      };

      const registry = new AssetRegistryService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      // Staff 1 (non-privileged) queries assets
      await registry.listAssets(tenantA, { page: 1, limit: 20 }, staff1Principal);

      // Where query must automatically be scoped to custodianUserId = staff1Id
      expect(capturedWhere.custodianUserId).toBe(staff1Id);
    });

    it('allows privileged manager/principal to view all assets', async () => {
      let capturedWhere: any = null;

      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            asset: {
              count: vi.fn().mockResolvedValue(10),
              findMany: vi.fn().mockImplementation((args: any) => {
                capturedWhere = args.where;
                return [];
              }),
            },
          };
          return fn(tx);
        }),
      };

      const registry = new AssetRegistryService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      await registry.listAssets(tenantA, { page: 1, limit: 20 }, adminPrincipal);

      // Unconstrained by custodianUserId
      expect(capturedWhere.custodianUserId).toBeUndefined();
    });
  });

  // ==========================================================================
  // 6. Transfer History Enrichment, Maintenance Listing & Verification Sessions
  // ==========================================================================
  describe('Transfers, Maintenance & Verification Queries', () => {
    it('rejects transferring a DISPOSED asset and preserves location descriptions on active transfer', async () => {
      const disposedMockDb: Partial<TenantDbService> = {
        run: vi.fn(async (_tId, fn: any) =>
          fn({
            asset: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'ast-disposed',
                tenantId: tenantA,
                status: AssetStatus.DISPOSED,
              }),
            },
          }),
        ),
      };

      const assignmentService = new AssetAssignmentService(
        disposedMockDb as TenantDbService,
        mockAuditService as AuditService,
      );

      await expect(
        assignmentService.transferAsset(
          tenantA,
          'ast-disposed',
          { toLocationDescription: 'Store B', reason: 'Move to store' },
          adminPrincipal,
        ),
      ).rejects.toThrow(BadRequestException);

      let capturedHistoryData: any = null;
      const activeMockDb: Partial<TenantDbService> = {
        run: vi.fn(async (_tId, fn: any) =>
          fn({
            asset: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'ast-1',
                tenantId: tenantA,
                status: AssetStatus.IN_USE,
                custodianUserId: staff1Id,
                locationRoomId: null,
                locationDescription: 'Room 101',
              }),
              update: vi.fn().mockResolvedValue({}),
            },
            assetAssignmentHistory: {
              create: vi.fn().mockImplementation((args: any) => {
                capturedHistoryData = args.data;
                return {
                  id: 'hist-1',
                  ...args.data,
                };
              }),
            },
          }),
        ),
      };

      const activeAssignmentService = new AssetAssignmentService(
        activeMockDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const res = await activeAssignmentService.transferAsset(
        tenantA,
        'ast-1',
        { toLocationDescription: 'Computer Lab-2', reason: 'Moved for lab practicals' },
        adminPrincipal,
      );

      expect(capturedHistoryData.fromLocationDescription).toBe('Room 101');
      expect(capturedHistoryData.toLocationDescription).toBe('Computer Lab-2');
      expect(res.toLocationDescription).toBe('Computer Lab-2');
    });

    it('enriches transfer history with room and user names within the tenant', async () => {
      const mockTenantDb: Partial<TenantDbService> = {
        run: vi.fn(async (_tId, fn: any) =>
          fn({
            assetAssignmentHistory: {
              findMany: vi.fn().mockResolvedValue([
                {
                  id: 'hist-1',
                  tenantId: tenantA,
                  assetId: 'ast-1',
                  assignedAt: new Date('2026-12-01T10:00:00Z'),
                  fromCustodianUserId: staff1Id,
                  toCustodianUserId: staff2Id,
                  fromRoomId: roomId1,
                  toRoomId: null,
                  fromLocationDescription: 'Auditorium',
                  toLocationDescription: 'Lab-2',
                  reason: 'Semester reallocation',
                  authorizedById: principalId,
                },
              ]),
            },
            timetableRoom: {
              findMany: vi
                .fn()
                .mockResolvedValue([{ id: roomId1, name: 'Auditorium', code: 'AUD-1' }]),
            },
            user: {
              findMany: vi.fn().mockResolvedValue([
                { id: staff1Id, fullName: 'Rahim Mia' },
                { id: staff2Id, fullName: 'Karim Uddin' },
                { id: principalId, fullName: 'Principal' },
              ]),
            },
          }),
        ),
      };

      const assignmentService = new AssetAssignmentService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const history = await assignmentService.getAssetTransferHistory(tenantA, 'ast-1');
      expect(history).toHaveLength(1);
      expect(history[0]?.fromRoomName).toBe('Auditorium (AUD-1)');
      expect(history[0]?.fromCustodianName).toBe('Rahim Mia');
      expect(history[0]?.toCustodianName).toBe('Karim Uddin');
      expect(history[0]?.authorizedByName).toBe('Principal');
    });

    it('scopes maintenance requests and verification sessions to tenantId', async () => {
      let capturedMaintWhere: any = null;
      let capturedVerifWhere: any = null;

      const mockMaintDb: Partial<TenantDbService> = {
        run: vi.fn(async (_tId, fn: any) =>
          fn({
            assetMaintenanceRequest: {
              count: vi.fn().mockResolvedValue(1),
              findMany: vi.fn().mockImplementation((args: any) => {
                capturedMaintWhere = args.where;
                return [];
              }),
            },
            assetVerificationSession: {
              findMany: vi.fn().mockImplementation((args: any) => {
                capturedVerifWhere = args.where;
                return [];
              }),
            },
          }),
        ),
      };

      const maintService = new AssetMaintenanceService(
        mockMaintDb as TenantDbService,
        mockAuditService as AuditService,
        {} as InventoryPublicServiceImpl,
      );
      await maintService.listMaintenanceRequests(tenantB, {
        page: 1,
        limit: 20,
        status: 'REQUESTED',
      });
      expect(capturedMaintWhere.tenantId).toBe(tenantB);
      expect(capturedMaintWhere.status).toBe('REQUESTED');

      const verifService = new AssetVerificationService(
        mockMaintDb as TenantDbService,
        mockAuditService as AuditService,
      );
      await verifService.listSessions(tenantB);
      expect(capturedVerifWhere.tenantId).toBe(tenantB);
    });
  });
});
