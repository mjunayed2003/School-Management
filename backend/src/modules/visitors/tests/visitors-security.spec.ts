import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { VisitorsService } from '../services/visitors.service.js';

describe('Visitors Security Suite: Blacklist, Gate Check-in, Masking & Retention', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const TENANT_B = '22222222-2222-2222-2222-222222222222';

  const HOST_STAFF_USER = 'user-staff-host';
  const GATE_OFFICER_USER = 'user-gate-officer';
  const ADMIN_USER = 'user-admin-1';

  const GATE_ACTOR: AuthenticatedPrincipal = {
    userId: GATE_OFFICER_USER,
    tenantId: TENANT_A,
    role: 'SECURITY',
  };

  const ADMIN_ACTOR: AuthenticatedPrincipal = {
    userId: ADMIN_USER,
    tenantId: TENANT_A,
    role: 'ADMIN',
  };

  let mockTenantDb: any;
  let mockAuditService: any;
  let mockFieldEncryption: any;
  let mockNotificationsService: any;
  let visitorsService: VisitorsService;

  let visitorsDb: any[] = [];
  let blacklistDb: any[] = [];

  beforeEach(() => {
    visitorsDb = [];
    blacklistDb = [];

    mockAuditService = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    mockFieldEncryption = {
      encryptField: vi.fn().mockImplementation((val: string) => `ENC:${val}`),
      decryptField: vi
        .fn()
        .mockImplementation((val: string) => (val.startsWith('ENC:') ? val.slice(4) : val)),
      blindIndex: vi.fn().mockImplementation((val: string) => `BIDX:${val}`),
    };

    mockNotificationsService = {
      sendSms: vi.fn().mockResolvedValue({ status: 'SENT' }),
    };

    const mockTx: any = {
      visitorBlacklist: {
        findFirst: vi.fn().mockImplementation(({ where }: any) => {
          return (
            blacklistDb.find((b) => {
              if (b.tenantId !== where.tenantId) return false;
              if (where.isActive !== undefined && b.isActive !== where.isActive) return false;
              if (where.OR) {
                return where.OR.some((cond: any) => {
                  if (cond.phone && b.phone === cond.phone) return true;
                  if (cond.idNumberBlindIndex && b.idNumberBlindIndex === cond.idNumberBlindIndex)
                    return true;
                  if (
                    cond.visitorName?.equals &&
                    b.visitorName.toLowerCase() === cond.visitorName.equals.toLowerCase()
                  )
                    return true;
                  return false;
                });
              }
              return true;
            }) || null
          );
        }),
        create: vi.fn().mockImplementation(({ data }: any) => {
          const entry = {
            id: `bl-${blacklistDb.length + 1}`,
            ...data,
            createdAt: new Date(),
          };
          blacklistDb.push(entry);
          return entry;
        }),
        findMany: vi.fn().mockImplementation(({ where }: any) => {
          return blacklistDb.filter((b) => {
            if (b.tenantId !== where.tenantId) return false;
            if (where.isActive !== undefined && b.isActive !== where.isActive) return false;
            return true;
          });
        }),
        update: vi.fn().mockImplementation(({ where, data }: any) => {
          const id = where.tenantId_id?.id;
          const entry = blacklistDb.find((b) => b.id === id);
          if (entry) Object.assign(entry, data);
          return entry;
        }),
      },
      visitorLog: {
        create: vi.fn().mockImplementation(({ data }: any) => {
          const rec = {
            id: `vis-${visitorsDb.length + 1}`,
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          visitorsDb.push(rec);
          return rec;
        }),
        findUnique: vi.fn().mockImplementation(({ where }: any) => {
          const id = where.tenantId_id?.id || where.id;
          const tenantId = where.tenantId_id?.tenantId || where.tenantId;
          return (
            visitorsDb.find((v) => v.id === id && (!tenantId || v.tenantId === tenantId)) || null
          );
        }),
        findMany: vi.fn().mockImplementation(({ where }: any) => {
          return visitorsDb.filter((v) => {
            if (v.tenantId !== where.tenantId) return false;
            if (where.deletedAt === null && v.deletedAt !== null) return false;
            if (where.status && v.status !== where.status) return false;
            if (where.createdAt?.gte && v.createdAt < where.createdAt.gte) return false;
            if (where.createdAt?.lte && v.createdAt > where.createdAt.lte) return false;
            return true;
          });
        }),
        count: vi.fn().mockImplementation(({ where }: any) => {
          return visitorsDb.filter((v) => {
            if (v.tenantId !== where.tenantId) return false;
            return true;
          }).length;
        }),
        update: vi.fn().mockImplementation(({ where, data }: any) => {
          const id = where.tenantId_id?.id;
          const rec = visitorsDb.find((v) => v.id === id);
          if (rec) Object.assign(rec, data);
          return rec;
        }),
        deleteMany: vi.fn().mockImplementation(({ where }: any) => {
          const initialLen = visitorsDb.length;
          visitorsDb = visitorsDb.filter((v) => {
            if (v.tenantId !== where.tenantId) return true;
            if (where.createdAt?.lt && v.createdAt >= where.createdAt.lt) return true;
            return false;
          });
          return { count: initialLen - visitorsDb.length };
        }),
      },
      user: {
        findUnique: vi.fn().mockImplementation(({ where }: any) => {
          const id = where.tenantId_id?.id;
          if (id === HOST_STAFF_USER) {
            return {
              id,
              tenantId: TENANT_A,
              fullName: 'Mr. Karim Ullah',
              phone: 'ENC:01710000001',
            };
          }
          return null;
        }),
      },
    };

    mockTenantDb = {
      run: vi.fn().mockImplementation((tenantId: string, cb: any) => cb(mockTx)),
    };

    visitorsService = new VisitorsService(
      mockTenantDb,
      mockAuditService,
      mockFieldEncryption,
      mockNotificationsService,
    );
  });

  describe('Security Blacklist Enforcement', () => {
    it('blocks pre-registration of a blacklisted individual and raises Security Alert', async () => {
      // Add individual to blacklist
      await visitorsService.addToBlacklist(
        TENANT_A,
        {
          visitorName: 'Dangerous Intruder',
          phone: '01711999999',
          idNumber: '19891234567890',
          reason: 'Trespassed and caused disruption previously',
        },
        ADMIN_ACTOR,
      );

      // Attempt pre-registration matching phone
      await expect(
        visitorsService.preRegisterVisitor(
          TENANT_A,
          {
            visitorName: 'Some Person',
            phone: '01711999999',
            purpose: 'Meeting',
            hostUserId: HOST_STAFF_USER,
          },
          ADMIN_ACTOR,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('denies gate check-in if individual was added to blacklist after pre-registration', async () => {
      // Pre-register legitimate-looking visitor
      const preReg = await visitorsService.preRegisterVisitor(
        TENANT_A,
        {
          visitorName: 'Suspicious Individual',
          phone: '01811888888',
          purpose: 'Campus Tour',
          hostUserId: HOST_STAFF_USER,
        },
        ADMIN_ACTOR,
      );

      // Security adds person to blacklist before arrival
      await visitorsService.addToBlacklist(
        TENANT_A,
        {
          visitorName: 'Suspicious Individual',
          phone: '01811888888',
          reason: 'Legal restraining notice received',
        },
        ADMIN_ACTOR,
      );

      // Gate officer attempts check-in
      await expect(
        visitorsService.checkInVisitor(TENANT_A, preReg.id, { hasPhotoConsent: true }, GATE_ACTOR),
      ).rejects.toThrow(BadRequestException);

      const stored = visitorsDb.find((v) => v.id === preReg.id);
      expect(stored.status).toBe('DENIED');
    });
  });

  describe('Field Encryption & Presentation Masking', () => {
    it('encrypts NID/ID numbers at rest and returns masked version in API responses', async () => {
      const preReg = await visitorsService.preRegisterVisitor(
        TENANT_A,
        {
          visitorName: 'Mohammad Rahim',
          phone: '01911777777',
          idType: 'NID',
          idNumber: '19901234567890',
          purpose: 'Vendor meeting',
          hostUserId: HOST_STAFF_USER,
        },
        ADMIN_ACTOR,
      );

      // Verify DB record has encrypted field and blind index
      const stored = visitorsDb[0];
      expect(stored.idNumberEncrypted).toBe('ENC:19901234567890');
      expect(stored.idNumberBlindIndex).toBe('BIDX:19901234567890');

      // Verify response masks ID number (showing only last 4 digits)
      expect(preReg.maskedIdNumber).toBe('**********7890');
    });
  });

  describe('Gate Workflow, Badge Generation & Overstay Reporting', () => {
    it('checks in visitor, notifies host staff, and generates printable badge with token', async () => {
      const preReg = await visitorsService.preRegisterVisitor(
        TENANT_A,
        {
          visitorName: 'Amina Khatun',
          phone: '01611666666',
          purpose: 'Academic Discussion',
          hostUserId: HOST_STAFF_USER,
        },
        ADMIN_ACTOR,
      );

      const checkedIn = await visitorsService.checkInVisitor(
        TENANT_A,
        preReg.id,
        { badgeNumber: 'V-2026-001', hasPhotoConsent: true },
        GATE_ACTOR,
      );

      expect(checkedIn.status).toBe('CHECKED_IN');
      expect(checkedIn.badgeNumber).toBe('V-2026-001');
      expect(mockNotificationsService.sendSms).toHaveBeenCalledTimes(1);

      // Get printable badge
      const badge = await visitorsService.getVisitorBadge(TENANT_A, preReg.id, GATE_ACTOR);
      expect(badge.badgeNumber).toBe('V-2026-001');
      expect(badge.visitorName).toBe('Amina Khatun');
      expect(badge.badgeToken).toBeDefined();
      expect(badge.expiresAt).toBeDefined();
    });

    it('reports daily summary and detects overstay visitors (>8 hours without checkout)', async () => {
      const now = Date.now();

      // Normal visitor checked in 2 hours ago
      visitorsDb.push({
        id: 'vis-1',
        tenantId: TENANT_A,
        visitorName: 'Recent Visitor',
        status: 'CHECKED_IN',
        checkedInAt: new Date(now - 2 * 3600000),
        checkedOutAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      });

      // Overstay visitor checked in 10 hours ago
      visitorsDb.push({
        id: 'vis-2',
        tenantId: TENANT_A,
        visitorName: 'Overstaying Person',
        status: 'CHECKED_IN',
        checkedInAt: new Date(now - 10 * 3600000),
        checkedOutAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      });

      const todayStr = new Date().toISOString().slice(0, 10);
      const report = await visitorsService.getDailyReport(TENANT_A, todayStr, ADMIN_ACTOR);

      expect(report.totalVisitorsToday).toBe(2);
      expect(report.currentlyOnCampusCount).toBe(2);
      expect(report.overstayVisitors).toHaveLength(1);
      expect(report.overstayVisitors[0]?.visitorName).toBe('Overstaying Person');
    });

    it('retention cleanup deletes logs older than specified days', async () => {
      // Record from 200 days ago
      visitorsDb.push({
        id: 'vis-ancient',
        tenantId: TENANT_A,
        visitorName: 'Old Record',
        createdAt: new Date(Date.now() - 200 * 86400000),
      });

      // Record from today
      visitorsDb.push({
        id: 'vis-current',
        tenantId: TENANT_A,
        visitorName: 'Today Record',
        createdAt: new Date(),
      });

      const res = await visitorsService.cleanupExpiredVisitorLogs(TENANT_A, 180);
      expect(res.deletedCount).toBe(1);
      expect(visitorsDb.some((v) => v.id === 'vis-ancient')).toBe(false);
      expect(visitorsDb.some((v) => v.id === 'vis-current')).toBe(true);
    });

    it('enforces cross-tenant isolation: Tenant B cannot access Tenant A visitor', async () => {
      const visitorA = await visitorsService.preRegisterVisitor(
        TENANT_A,
        {
          visitorName: 'Tenant A Visitor',
          phone: '01511555555',
          purpose: 'Inspection',
          hostUserId: HOST_STAFF_USER,
        },
        ADMIN_ACTOR,
      );

      const TENANT_B_GATE: AuthenticatedPrincipal = {
        userId: 'gate-b',
        tenantId: TENANT_B,
        role: 'SECURITY',
      };

      await expect(
        visitorsService.getVisitorById(TENANT_B, visitorA.id, TENANT_B_GATE),
      ).rejects.toThrow(NotFoundException);
    });

    it('catches blacklisted visitor regardless of country code prefix in phone number', async () => {
      // Blacklist entry stored as standard 11 digits
      await visitorsService.addToBlacklist(
        TENANT_A,
        {
          visitorName: 'Troublemaker',
          phone: '01711999999',
          reason: 'Severe campus disruption',
        },
        ADMIN_ACTOR,
      );

      // Pre-registration with +88 prefix
      await expect(
        visitorsService.preRegisterVisitor(
          TENANT_A,
          {
            visitorName: 'Troublemaker Alias',
            phone: '+8801711999999',
            purpose: 'Attempting entry',
            hostUserId: HOST_STAFF_USER,
          },
          ADMIN_ACTOR,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('catches blacklisted visitor at gate check-in via NID blind index even with different phone', async () => {
      const blacklistedNid = '19852691234567890';
      await visitorsService.addToBlacklist(
        TENANT_A,
        {
          visitorName: 'Known Offender',
          idNumber: blacklistedNid,
          reason: 'Security threat',
        },
        ADMIN_ACTOR,
      );

      // Record pre-registered before blacklist or with spoofed name
      visitorsDb.push({
        id: 'vis-spoofed',
        tenantId: TENANT_A,
        visitorName: 'Innocent Name',
        phone: '01888000999', // Different unflagged phone
        idNumberBlindIndex: `BIDX:${blacklistedNid}`,
        status: 'PRE_REGISTERED',
        createdAt: new Date(),
        deletedAt: null,
      });

      // Gate check-in must detect the NID match and reject
      await expect(
        visitorsService.checkInVisitor(
          TENANT_A,
          'vis-spoofed',
          { badgeNumber: 'V-001' },
          GATE_ACTOR,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('enforces valid state transitions for cancelVisitor, checkIn, and checkOut', async () => {
      const preReg = await visitorsService.preRegisterVisitor(
        TENANT_A,
        {
          visitorName: 'Scheduled Parent',
          phone: '01755000111',
          purpose: 'Progress review',
        },
        ADMIN_ACTOR,
      );

      expect(preReg.hostUserId).toBe(ADMIN_ACTOR.userId);

      // Cannot check out before check-in
      await expect(
        visitorsService.checkOutVisitor(TENANT_A, preReg.id, {}, GATE_ACTOR),
      ).rejects.toThrow(BadRequestException);

      // Cancel pre-registered visit
      const cancelled = await visitorsService.cancelVisitor(TENANT_A, preReg.id, ADMIN_ACTOR);
      expect(cancelled.status).toBe('CANCELLED');

      // Cannot check in a cancelled visit
      await expect(
        visitorsService.checkInVisitor(TENANT_A, preReg.id, { badgeNumber: 'V-999' }, GATE_ACTOR),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
