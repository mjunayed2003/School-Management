import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { LibraryCirculationService } from '../services/library-circulation.service.js';
import { LibraryPermissionGuard } from '../guards/library-permission.guard.js';
import { serializeLibraryPayload } from '../library-serializer.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

describe('Library Module Concurrency & Circulation Tests', () => {
  const tenantA = '11111111-1111-1111-1111-111111111111';
  const tenantB = '22222222-2222-2222-2222-222222222222';
  const copyId = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  const memberId = 'mmmmmmmm-mmmm-mmmm-mmmm-mmmmmmmmmmmm';
  const staffUserId = 'ssssssss-ssss-ssss-ssss-ssssssssssss';

  let mockTenantDb: Partial<TenantDbService>;
  let mockAuditService: Partial<AuditService>;

  beforeEach(() => {
    mockAuditService = {
      record: vi.fn().mockResolvedValue({ id: 'audit-lib-1' } as any),
    };
  });

  describe('Concurrency-Safe Issue (Double Issue Prevention)', () => {
    it('fails when two concurrent requests attempt to issue the same available book copy', async () => {
      let isCopyAvailable = true;

      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            libraryMember: {
              findFirst: vi.fn().mockResolvedValue({
                id: memberId,
                tenantId: tenantA,
                status: 'ACTIVE',
                issuedBooksCount: 0,
                maxBooksAllowed: 2,
                issueDurationDays: 14,
              }),
              update: vi.fn().mockResolvedValue({}),
            },
            libraryCopy: {
              updateMany: vi.fn().mockImplementation(({ where }) => {
                // If already issued, count is 0!
                if (where.status === 'AVAILABLE' && isCopyAvailable) {
                  isCopyAvailable = false; // Transitioned!
                  return { count: 1 };
                }
                return { count: 0 }; // Second concurrent caller gets 0
              }),
              findUnique: vi.fn().mockResolvedValue({
                id: copyId,
                bookId: 'book-1',
                status: 'ISSUED',
              }),
            },
            libraryIssue: {
              create: vi.fn().mockResolvedValue({
                id: 'issue-1',
                copyId,
                memberId,
                status: 'ISSUED',
              }),
            },
            libraryBook: {
              update: vi.fn().mockResolvedValue({}),
            },
          };
          return fn(tx);
        }),
      };

      const circulationService = new LibraryCirculationService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const principal: AuthenticatedPrincipal = {
        userId: staffUserId,
        tenantId: tenantA,
        role: 'LIBRARIAN',
      };

      // 1. First concurrent caller succeeds
      const firstIssue = await circulationService.issueBook(
        tenantA,
        { copyId, memberId },
        principal,
      );
      expect(firstIssue.id).toBe('issue-1');

      // 2. Second concurrent caller fails with ConflictException
      await expect(
        circulationService.issueBook(tenantA, { copyId, memberId }, principal),
      ).rejects.toThrow(/Book copy is not available for issue/i);
    });

    it('blocks issue if member has reached their maximum allowed book quota', async () => {
      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            libraryMember: {
              findFirst: vi.fn().mockResolvedValue({
                id: memberId,
                tenantId: tenantA,
                status: 'ACTIVE',
                issuedBooksCount: 2, // Reached max limit!
                maxBooksAllowed: 2,
                issueDurationDays: 14,
              }),
            },
          };
          return fn(tx);
        }),
      };

      const circulationService = new LibraryCirculationService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const principal: AuthenticatedPrincipal = {
        userId: staffUserId,
        tenantId: tenantA,
        role: 'LIBRARIAN',
      };

      await expect(
        circulationService.issueBook(tenantA, { copyId, memberId }, principal),
      ).rejects.toThrow(/maximum allowed limit of 2 issued books/i);
    });
  });

  describe('Fine Calculation Table Tests', () => {
    const dailyRate = 500n; // 500 poisha = 5.00 BDT per day

    it('assesses 0 fine for on-time return', async () => {
      const dueDate = new Date(Date.now() + 5 * 24 * 3600 * 1000); // Due in future

      let fineCharged = 0n;

      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            libraryIssue: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'issue-1',
                tenantId: tenantA,
                copyId,
                bookId: 'book-1',
                memberId,
                dueDate,
                status: 'ISSUED',
                member: { issuedBooksCount: 1 },
              }),
              update: vi.fn().mockImplementation(({ data }) => {
                fineCharged = data.fineAmount;
                return { id: 'issue-1', ...data };
              }),
            },
            libraryFineRule: {
              findFirst: vi.fn().mockResolvedValue({
                dailyFineMinorUnits: dailyRate,
                gracePeriodDays: 0,
              }),
            },
            libraryCopy: { update: vi.fn().mockResolvedValue({}) },
            libraryMember: { update: vi.fn().mockResolvedValue({}) },
            libraryBook: { update: vi.fn().mockResolvedValue({}) },
          };
          return fn(tx);
        }),
      };

      const circulationService = new LibraryCirculationService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const principal: AuthenticatedPrincipal = {
        userId: staffUserId,
        tenantId: tenantA,
        role: 'LIBRARIAN',
      };

      await circulationService.returnBook(tenantA, { issueId: 'issue-1' }, principal);
      expect(fineCharged).toBe(0n);
    });

    it('calculates exact overdue fine (5 days overdue at 500 poisha = 2500 poisha)', async () => {
      const dueDate = new Date(Date.now() - 5 * 24 * 3600 * 1000); // 5 days ago

      let fineCharged = 0n;

      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            libraryIssue: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'issue-1',
                tenantId: tenantA,
                copyId,
                bookId: 'book-1',
                memberId,
                dueDate,
                status: 'ISSUED',
                member: { issuedBooksCount: 1 },
              }),
              update: vi.fn().mockImplementation(({ data }) => {
                fineCharged = data.fineAmount;
                return { id: 'issue-1', ...data };
              }),
            },
            libraryFineRule: {
              findFirst: vi.fn().mockResolvedValue({
                dailyFineMinorUnits: dailyRate,
                gracePeriodDays: 0,
              }),
            },
            libraryCopy: { update: vi.fn().mockResolvedValue({}) },
            libraryMember: { update: vi.fn().mockResolvedValue({}) },
            libraryBook: { update: vi.fn().mockResolvedValue({}) },
          };
          return fn(tx);
        }),
      };

      const circulationService = new LibraryCirculationService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const principal: AuthenticatedPrincipal = {
        userId: staffUserId,
        tenantId: tenantA,
        role: 'LIBRARIAN',
      };

      await circulationService.returnBook(tenantA, { issueId: 'issue-1' }, principal);
      expect(fineCharged).toBe(2500n);
    });

    it('respects grace period in fine calculation (10 days overdue with 2 grace days = 8 days charged)', async () => {
      const dueDate = new Date(Date.now() - 10 * 24 * 3600 * 1000); // 10 days ago

      let fineCharged = 0n;

      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            libraryIssue: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'issue-1',
                tenantId: tenantA,
                copyId,
                bookId: 'book-1',
                memberId,
                dueDate,
                status: 'ISSUED',
                member: { issuedBooksCount: 1 },
              }),
              update: vi.fn().mockImplementation(({ data }) => {
                fineCharged = data.fineAmount;
                return { id: 'issue-1', ...data };
              }),
            },
            libraryFineRule: {
              findFirst: vi.fn().mockResolvedValue({
                dailyFineMinorUnits: dailyRate,
                gracePeriodDays: 2, // 2 grace days!
              }),
            },
            libraryCopy: { update: vi.fn().mockResolvedValue({}) },
            libraryMember: { update: vi.fn().mockResolvedValue({}) },
            libraryBook: { update: vi.fn().mockResolvedValue({}) },
          };
          return fn(tx);
        }),
      };

      const circulationService = new LibraryCirculationService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const principal: AuthenticatedPrincipal = {
        userId: staffUserId,
        tenantId: tenantA,
        role: 'LIBRARIAN',
      };

      await circulationService.returnBook(tenantA, { issueId: 'issue-1' }, principal);
      expect(fineCharged).toBe(4000n); // (10 - 2) * 500 = 4000
    });
  });

  describe('Lost Book Handling', () => {
    it('assesses book replacement price plus processing fee for lost books', async () => {
      const bookPrice = 65000n; // 650 BDT
      const processingFee = 10000n; // 100 BDT
      let totalCharge = 0n;

      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            libraryIssue: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'issue-1',
                tenantId: tenantA,
                copyId,
                bookId: 'book-1',
                memberId,
                status: 'ISSUED',
                book: { price: bookPrice },
                member: { issuedBooksCount: 1 },
              }),
              update: vi.fn().mockImplementation(({ data }) => {
                totalCharge = data.lostDamageCharge;
                return { id: 'issue-1', ...data };
              }),
            },
            libraryFineRule: {
              findFirst: vi.fn().mockResolvedValue({
                lostProcessingFee: processingFee,
              }),
            },
            libraryCopy: { update: vi.fn().mockResolvedValue({}) },
            libraryMember: { update: vi.fn().mockResolvedValue({}) },
          };
          return fn(tx);
        }),
      };

      const circulationService = new LibraryCirculationService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const principal: AuthenticatedPrincipal = {
        userId: staffUserId,
        tenantId: tenantA,
        role: 'LIBRARIAN',
      };

      await circulationService.reportLostBook(
        tenantA,
        { issueId: 'issue-1', remarks: 'Lost during transit' },
        principal,
      );

      expect(totalCharge).toBe(75000n); // 65000 + 10000 = 75000 poisha (750 BDT)
    });
  });

  describe('Cross-Tenant Library Isolation', () => {
    it('prevents Tenant B from issuing or modifying Tenant A book copies', async () => {
      mockTenantDb = {
        run: vi.fn(async (tenantId, fn: any) => {
          const tx = {
            libraryMember: {
              findFirst: vi.fn().mockImplementation(({ where }) => {
                if (where.tenantId === tenantB && where.id === memberId) {
                  return null; // Tenant B member cannot be found in Tenant A
                }
                return { id: memberId, tenantId: tenantA };
              }),
            },
          };
          return fn(tx);
        }),
      };

      const circulationService = new LibraryCirculationService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const tenantBPrincipal: AuthenticatedPrincipal = {
        userId: 'user-b',
        tenantId: tenantB,
        role: 'LIBRARIAN',
      };

      await expect(
        circulationService.issueBook(tenantB, { copyId, memberId }, tenantBPrincipal),
      ).rejects.toThrow(/not found/i);
    });
  });

  describe('Fine Settlement, IDOR Scoping & BigInt JSON Serialization', () => {
    it('pays and waives assessed fines and blocks double settlement', async () => {
      let finePaid = false;
      const updateMock = vi.fn().mockImplementation(({ data }) => {
        finePaid = Boolean(data.finePaid);
        return { id: 'issue-fine-1', finePaid: data.finePaid, fineWaived: data.fineWaived };
      });

      mockTenantDb = {
        run: vi.fn(async (_tenantId, fn: any) => {
          const tx = {
            libraryIssue: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'issue-fine-1',
                tenantId: tenantA,
                fineAmount: 2500n,
                lostDamageCharge: 0n,
                finePaid,
                fineWaived: false,
              }),
              update: updateMock,
            },
          };
          return fn(tx);
        }),
      };

      const circulationService = new LibraryCirculationService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const librarianPrincipal: AuthenticatedPrincipal = {
        userId: staffUserId,
        tenantId: tenantA,
        role: 'LIBRARIAN',
      };

      await circulationService.settleFine(
        tenantA,
        { issueId: 'issue-fine-1', action: 'PAY' },
        librarianPrincipal,
      );
      expect(updateMock).toHaveBeenCalledWith({
        where: { tenantId_id: { tenantId: tenantA, id: 'issue-fine-1' } },
        data: { finePaid: true, fineWaived: false },
      });

      await expect(
        circulationService.settleFine(
          tenantA,
          { issueId: 'issue-fine-1', action: 'WAIVE' },
          librarianPrincipal,
        ),
      ).rejects.toThrow(/already settled or waived/i);
    });

    it('restricts non-staff callers in listIssues to their own membership only (IDOR protection)', async () => {
      const findManyMock = vi.fn().mockResolvedValue([]);
      const countMock = vi.fn().mockResolvedValue(0);

      mockTenantDb = {
        run: vi.fn(async (_tenantId, fn: any) => {
          const tx = {
            libraryMember: {
              findFirst: vi.fn().mockResolvedValue({ id: 'own-member-id' }),
            },
            libraryIssue: {
              findMany: findManyMock,
              count: countMock,
            },
          };
          return fn(tx);
        }),
      };

      const circulationService = new LibraryCirculationService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const studentPrincipal: AuthenticatedPrincipal = {
        userId: 'student-user-1',
        tenantId: tenantA,
        role: 'STUDENT',
      };

      await circulationService.listIssues(
        tenantA,
        { memberId: 'other-student-member-id' },
        studentPrincipal,
      );

      expect(findManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: tenantA,
            memberId: 'own-member-id',
          }),
        }),
      );
    });

    it('serializes Prisma BigInt values into JSON-safe fields with minor-unit aliases', () => {
      const serialized = serializeLibraryPayload({
        book: { id: 'b1', price: 35000n },
        rule: { dailyFineMinorUnits: 500n, lostProcessingFee: 10000n },
        issue: { fineAmount: 1500n, lostDamageCharge: 0n },
      });

      expect(() => JSON.stringify(serialized)).not.toThrow();
      expect((serialized.book as Record<string, unknown>).priceMinorUnits).toBe(35000);
      expect((serialized.rule as Record<string, unknown>).lostProcessingFeeMinorUnits).toBe(10000);
      expect((serialized.issue as Record<string, unknown>).fineMinorUnits).toBe(1500);
    });

    it('blocks privilege escalation from TEACHER and STUDENT on manage/issue actions', () => {
      const reflector = {
        getAllAndOverride: vi.fn().mockReturnValue('library.manage'),
      } as unknown as Reflector;
      const guard = new LibraryPermissionGuard(reflector);

      const makeCtx = (principal?: Partial<AuthenticatedPrincipal>) =>
        ({
          getHandler: () => ({}),
          getClass: () => ({}),
          switchToHttp: () => ({
            getRequest: () => ({ user: principal }),
          }),
        }) as unknown as ExecutionContext;

      expect(() =>
        guard.canActivate(makeCtx({ userId: 't1', tenantId: tenantA, role: 'TEACHER' })),
      ).toThrow(ForbiddenException);

      (reflector.getAllAndOverride as ReturnType<typeof vi.fn>).mockReturnValue('library.issue');
      expect(() =>
        guard.canActivate(makeCtx({ userId: 's1', tenantId: tenantA, role: 'STUDENT' })),
      ).toThrow(ForbiddenException);

      expect(() => guard.canActivate(makeCtx(undefined))).toThrow(ForbiddenException);
    });
  });
});
