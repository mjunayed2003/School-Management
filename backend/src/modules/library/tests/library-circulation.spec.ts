import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LibraryCirculationService } from '../services/library-circulation.service.js';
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
});
