import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { HrStaffService } from '../services/hr-staff.service.js';
import { HrDocumentService } from '../services/hr-document.service.js';
import { HrLeaveService } from '../services/hr-leave.service.js';
import { HrPerformanceService } from '../services/hr-performance.service.js';
import { HrPermissionGuard, HR_PERMISSION_KEY } from '../guards/hr-permission.guard.js';
import type { StorageService } from '../../../core/storage/storage.service.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { ConfigService } from '../../../core/config/config.service.js';
import type { CipherService } from '../../../core/security/cipher.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

describe('HR Module Security & Privacy Tests', () => {
  const tenantA = '11111111-1111-1111-1111-111111111111';
  const staffAId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const staffBId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const userAId = 'user-a-1111-1111-1111-111111111111';
  const userBId = 'user-b-2222-2222-2222-222222222222';
  const hrManagerId = 'hr-mgr-9999-9999-9999-999999999999';

  const teacherAPrincipal: AuthenticatedPrincipal = {
    userId: userAId,
    tenantId: tenantA,
    role: 'TEACHER',
  };

  const hrManagerPrincipal: AuthenticatedPrincipal = {
    userId: hrManagerId,
    tenantId: tenantA,
    role: 'HR_MANAGER',
  };

  let mockTenantDb: Partial<TenantDbService>;
  let mockAuditService: Partial<AuditService>;
  let mockConfigService: Partial<ConfigService>;
  let mockCipherService: Partial<CipherService>;

  beforeEach(() => {
    mockAuditService = {
      record: vi.fn().mockResolvedValue({ id: 'audit-1' } as any),
    };

    mockConfigService = {
      get: vi.fn((key: string) => {
        if (key === 'jwtAccessSecret')
          return { unwrap: () => 'test-hr-secret-key-min-32-chars-long' } as any;
        return undefined;
      }),
    };

    mockCipherService = {
      encrypt: vi.fn((plain: string) => `cipher:${plain}`),
      decrypt: vi.fn((bundle: string) => bundle.replace('cipher:', '')),
    };
  });

  describe('IDOR & Principal-Level Scoping on Staff Profiles', () => {
    it('blocks a teacher from accessing another teacher staff profile', async () => {
      mockTenantDb = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            hrStaffProfile: {
              findFirst: vi.fn().mockImplementation(({ where }) => {
                if (where.id === staffBId) {
                  return Promise.resolve({
                    id: staffBId,
                    tenantId: tenantA,
                    userId: userBId, // Profile belongs to userB
                    employeeId: 'EMP-002',
                    department: 'Mathematics',
                    designation: 'Assistant Teacher',
                    joiningDate: new Date('2025-01-01'),
                    status: 'ACTIVE',
                    createdAt: new Date(),
                    updatedAt: new Date(),
                  });
                }
                return Promise.resolve(null);
              }),
            },
          };
          return fn(tx);
        }),
      };

      const staffService = new HrStaffService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      // Teacher A attempts to access Teacher B's profile
      await expect(
        staffService.getStaffProfileById(tenantA, staffBId, teacherAPrincipal),
      ).rejects.toThrow(/You are not authorized to view another employee profile/i);
    });

    it('blocks a teacher from listing all employee profiles', async () => {
      mockTenantDb = {
        run: vi.fn(async (tId, fn: any) => fn({})),
      };

      const staffService = new HrStaffService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      await expect(
        staffService.listStaffProfiles(tenantA, { page: 1, limit: 20 }, teacherAPrincipal),
      ).rejects.toThrow(/You do not have permission to view all staff profiles/i);
    });

    it('allows HR manager to view any staff profile', async () => {
      mockTenantDb = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            hrStaffProfile: {
              findFirst: vi.fn().mockResolvedValue({
                id: staffBId,
                tenantId: tenantA,
                userId: userBId,
                employeeId: 'EMP-002',
                department: 'Mathematics',
                designation: 'Assistant Teacher',
                joiningDate: new Date('2025-01-01'),
                status: 'ACTIVE',
                createdAt: new Date(),
                updatedAt: new Date(),
              }),
            },
          };
          return fn(tx);
        }),
      };

      const staffService = new HrStaffService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const profile = await staffService.getStaffProfileById(tenantA, staffBId, hrManagerPrincipal);
      expect(profile.employeeId).toBe('EMP-002');
    });
  });

  describe('Document Security & Mandatory View Logging', () => {
    it('rejects upload with executable polyglot script payload', async () => {
      mockTenantDb = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            hrStaffProfile: {
              findFirst: vi.fn().mockResolvedValue({ id: staffAId, userId: userAId }),
            },
          };
          return fn(tx);
        }),
      };

      const documentService = new HrDocumentService(
        mockTenantDb as TenantDbService,
        mockConfigService as ConfigService,
        mockAuditService as AuditService,
        mockCipherService as CipherService,
      );

      // PDF header followed by a malicious script
      const maliciousBuffer = Buffer.concat([
        Buffer.from('%PDF-1.4\n'),
        Buffer.from('<script>alert("pwned")</script>'),
      ]);

      await expect(
        documentService.uploadDocument(
          tenantA,
          staffAId,
          {
            documentType: 'NID_COPY',
            title: 'National ID',
            fileName: 'nid.pdf',
            fileContentBase64: maliciousBuffer.toString('base64'),
          },
          teacherAPrincipal,
        ),
      ).rejects.toThrow(/potential script content detected/i);
    });

    it('rejects document path traversal in filename', async () => {
      mockTenantDb = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            hrStaffProfile: {
              findFirst: vi.fn().mockResolvedValue({ id: staffAId, userId: userAId }),
            },
          };
          return fn(tx);
        }),
      };

      const documentService = new HrDocumentService(
        mockTenantDb as TenantDbService,
        mockConfigService as ConfigService,
        mockAuditService as AuditService,
        mockCipherService as CipherService,
      );

      const validPdfBase64 = Buffer.from('%PDF-1.4 safe content').toString('base64');

      await expect(
        documentService.uploadDocument(
          tenantA,
          staffAId,
          {
            documentType: 'NID_COPY',
            title: 'National ID',
            fileName: '../../etc/passwd',
            fileContentBase64: validPdfBase64,
          },
          teacherAPrincipal,
        ),
      ).rejects.toThrow(/Invalid filename path traversal attempt/i);
    });

    it('creates an access log on every document view/download', async () => {
      const docId = 'doc-1111-1111-1111-111111111111';
      const fakePdf = Buffer.from('%PDF-1.4 genuine content');
      const sha256 = crypto.createHash('sha256').update(fakePdf).digest('hex');

      // Create a temporary file on disk
      const tempDir = path.resolve(process.cwd(), 'uploads', tenantA, 'hr-documents');
      if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
      const storageKey = 'temp-test-doc.pdf';
      fs.writeFileSync(path.join(tempDir, storageKey), fakePdf);

      const accessLogCreateMock = vi.fn().mockResolvedValue({});

      mockTenantDb = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            hrDocument: {
              findFirst: vi.fn().mockResolvedValue({
                id: docId,
                tenantId: tenantA,
                staffProfileId: staffAId,
                storageKey,
                checksumSha256: sha256,
                mimeType: 'application/pdf',
                fileName: 'nid.pdf',
              }),
            },
            hrDocumentAccessLog: {
              create: accessLogCreateMock,
            },
          };
          return fn(tx);
        }),
      };

      const documentService = new HrDocumentService(
        mockTenantDb as TenantDbService,
        mockConfigService as ConfigService,
        mockAuditService as AuditService,
        mockCipherService as CipherService,
      );

      // Generate token
      const expiresAt = Date.now() + 10000;
      const secret = 'test-hr-secret-key-min-32-chars-long';
      const sig = crypto
        .createHmac('sha256', secret)
        .update(`${tenantA}:${docId}:${userAId}:${expiresAt}`)
        .digest('hex');
      const token = `${tenantA}:${userAId}:${expiresAt}:${sig}`;

      const res = await documentService.verifyAndRetrieveDocument(
        docId,
        token,
        '127.0.0.1',
        'Mozilla/5.0 Test',
      );

      expect(res.buffer).toEqual(fakePdf);
      expect(accessLogCreateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            documentId: docId,
            actorUserId: userAId,
            accessReason: 'DOCUMENT_RETRIEVAL_DOWNLOAD',
          }),
        }),
      );

      // Clean up temp file
      try {
        fs.unlinkSync(path.join(tempDir, storageKey));
      } catch {
        // Ignore cleanup failure in test temp dir
      }
    });
  });

  describe('Leave Approval Concurrency & Integrity Safety', () => {
    it('blocks skipping levels in the leave approval chain', async () => {
      const appId = 'app-1111-1111-1111-111111111111';

      mockTenantDb = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            hrLeaveApplication: {
              findFirst: vi.fn().mockResolvedValue({
                id: appId,
                tenantId: tenantA,
                status: 'PENDING_APPROVAL',
                currentApprovalLevel: 1, // Step 1 is pending
                totalApprovalLevels: 2,
                approvals: [
                  { id: 'step-1', level: 1, status: 'PENDING' },
                  { id: 'step-2', level: 2, status: 'PENDING' },
                ],
              }),
            },
          };
          return fn(tx);
        }),
      };

      const leaveService = new HrLeaveService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      // Attempt to review Level 2 while Level 1 is still pending
      await expect(
        leaveService.reviewLeaveStep(
          tenantA,
          appId,
          2,
          { action: 'APPROVE', remarks: 'Trying to skip level 1' },
          hrManagerPrincipal,
        ),
      ).rejects.toThrow(/Cannot review level 2. Current expected approval level is 1/i);
    });

    it('prevents negative balance under concurrent final approvals', async () => {
      const appId = 'app-1111-1111-1111-111111111111';

      mockTenantDb = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            hrLeaveApplication: {
              findFirst: vi.fn().mockResolvedValue({
                id: appId,
                tenantId: tenantA,
                staffProfileId: staffAId,
                leaveTypeId: 'lt-annual',
                startDate: new Date('2025-06-01'),
                totalDays: 5,
                status: 'PENDING_APPROVAL',
                currentApprovalLevel: 2,
                totalApprovalLevels: 2,
                approvals: [
                  { id: 'step-1', level: 1, status: 'APPROVED' },
                  { id: 'step-2', level: 2, status: 'PENDING' },
                ],
              }),
            },
            hrLeaveApprovalChain: {
              update: vi.fn().mockResolvedValue({}),
            },
            hrLeaveBalanceRecord: {
              // Simulated atomic check: count is 0 because remainingDays was already consumed by a concurrent request
              updateMany: vi.fn().mockResolvedValue({ count: 0 }),
            },
          };
          return fn(tx);
        }),
      };

      const leaveService = new HrLeaveService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      await expect(
        leaveService.reviewLeaveStep(
          tenantA,
          appId,
          2,
          { action: 'APPROVE', remarks: 'Final approval' },
          hrManagerPrincipal,
        ),
      ).rejects.toThrow(
        /Atomic leave balance deduction failed: Insufficient remaining leave balance/i,
      );
    });

    it('blocks employee from approving their own leave application (maker-checker separation)', async () => {
      const appId = 'app-self-approval-1';

      mockTenantDb = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            hrLeaveApplication: {
              findFirst: vi.fn().mockResolvedValue({
                id: appId,
                tenantId: tenantA,
                staffProfileId: staffAId,
                staffProfile: { id: staffAId, userId: hrManagerId }, // Belongs to hrManager
                status: 'PENDING_APPROVAL',
                currentApprovalLevel: 1,
                totalApprovalLevels: 2,
                approvals: [{ id: 'step-1', level: 1, status: 'PENDING' }],
              }),
            },
          };
          return fn(tx);
        }),
      };

      const leaveService = new HrLeaveService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      // HR manager applies and tries to approve their own leave
      await expect(
        leaveService.reviewLeaveStep(
          tenantA,
          appId,
          1,
          { action: 'APPROVE', remarks: 'Self approval attempt' },
          hrManagerPrincipal,
        ),
      ).rejects.toThrow(/Maker-checker violation: You cannot approve your own leave application/i);
    });

    it('blocks leave application when requested days exceed remaining days minus pending days', async () => {
      mockTenantDb = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            hrStaffProfile: {
              findFirst: vi.fn().mockResolvedValue({
                id: staffAId,
                userId: userAId,
              }),
            },
            hrLeaveTypeConfig: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'lt-1',
                name: 'Casual Leave',
                requiresAttachment: false,
              }),
            },
            hrLeaveBalanceRecord: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'bal-1',
                allocatedDays: 10,
                usedDays: 0,
                remainingDays: 10,
                pendingDays: 8, // 8 days already pending approval! Only 2 effectively available
              }),
            },
          };
          return fn(tx);
        }),
      };

      const leaveService = new HrLeaveService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      // Attempt to apply for 5 days when only 2 days (10 - 8) are available
      await expect(
        leaveService.applyLeave(
          tenantA,
          {
            leaveTypeId: 'lt-1',
            startDate: '2026-11-20',
            endDate: '2026-11-24', // 5 days
            reason: 'Excess pending test',
          },
          teacherAPrincipal,
        ),
      ).rejects.toThrow(/Insufficient leave balance.*Available \(after pending\): 2/i);
    });
  });

  describe('Performance Appraisal Privacy Scoping', () => {
    it('strictly forbids peer colleagues from viewing another staff performance appraisal', async () => {
      const reviewId = 'review-1111-1111-1111-111111111111';

      mockTenantDb = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            hrPerformanceReview: {
              findFirst: vi.fn().mockResolvedValue({
                id: reviewId,
                tenantId: tenantA,
                cycleId: 'cycle-1',
                staffProfile: { id: staffAId, userId: userAId }, // Belongs to userA
                reviewerProfile: { id: staffBId, userId: userBId }, // Reviewer is userB
                cycle: { title: 'Annual 2025' },
              }),
            },
          };
          return fn(tx);
        }),
      };

      const performanceService = new HrPerformanceService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const thirdTeacherPrincipal: AuthenticatedPrincipal = {
        userId: 'peer-user-3333-3333-3333-333333333333',
        tenantId: tenantA,
        role: 'TEACHER',
      };

      // Peer teacher attempts to read userA's performance review
      await expect(
        performanceService.getReviewById(tenantA, reviewId, thirdTeacherPrincipal),
      ).rejects.toThrow(/You are not authorized to view this performance review/i);
    });

    it('listAllReviews resolves staff display names cleanly', async () => {
      mockTenantDb = {
        run: vi.fn(async (_tId, fn: any) => {
          const tx = {
            hrPerformanceReview: {
              findMany: vi.fn().mockResolvedValue([
                {
                  id: 'rev-all-1',
                  tenantId: tenantA,
                  cycleId: 'cyc-1',
                  cycle: { title: 'Annual Appraisal 2026' },
                  staffProfileId: staffAId,
                  staffProfile: {
                    id: staffAId,
                    employeeId: 'EMP-101',
                    metadata: { fullName: 'Karim Uddin' },
                  },
                  reviewerStaffProfileId: staffBId,
                  reviewerProfile: {
                    id: staffBId,
                    employeeId: 'EMP-001',
                    metadata: { name: 'Principal Rahman' },
                  },
                  status: 'SELF_REVIEW_SUBMITTED',
                  overallScore: 88,
                  overallRating: 'EXCEEDS',
                  recommendations: 'Recommended for senior scale',
                  createdAt: new Date(),
                },
              ]),
            },
          };
          return fn(tx);
        }),
      };

      const performanceService = new HrPerformanceService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const results = await performanceService.listAllReviews(tenantA);
      expect(results).toHaveLength(1);
      expect(results[0]!.employeeName).toBe('Karim Uddin');
      expect(results[0]!.reviewerName).toBe('Principal Rahman');
      expect(results[0]!.overallScore).toBe(88);
    });

    it('listCycles includes _count.reviews and finalizeReview allows HEADMASTER while denying TEACHER', async () => {
      mockTenantDb = {
        run: vi.fn(async (_tId, fn: any) => {
          const tx = {
            hrPerformanceCycle: {
              findMany: vi.fn().mockResolvedValue([
                {
                  id: 'cyc-2026',
                  tenantId: tenantA,
                  title: 'Annual 2026',
                  cycleType: 'ANNUAL',
                  status: 'ACTIVE',
                  startDate: new Date('2026-01-01'),
                  endDate: new Date('2026-12-31'),
                  _count: { reviews: 7 },
                  createdAt: new Date(),
                },
              ]),
            },
            hrPerformanceReview: {
              findFirst: vi.fn().mockResolvedValue({
                id: 'rev-fin-1',
                tenantId: tenantA,
                cycleId: 'cyc-2026',
                staffProfile: { id: staffAId, employeeId: 'EMP-101' },
                reviewerProfile: { id: staffBId, employeeId: 'EMP-001' },
                cycle: { title: 'Annual 2026' },
                overallScore: 90,
                overallRating: 'OUTSTANDING',
                recommendations: 'Approve increment',
                status: 'MANAGER_REVIEW_COMPLETED',
              }),
              update: vi.fn().mockResolvedValue({
                id: 'rev-fin-1',
                tenantId: tenantA,
                cycleId: 'cyc-2026',
                staffProfile: { id: staffAId, employeeId: 'EMP-101' },
                reviewerProfile: { id: staffBId, employeeId: 'EMP-001' },
                cycle: { title: 'Annual 2026' },
                overallScore: 90,
                overallRating: 'OUTSTANDING',
                recommendations: 'Approve increment',
                status: 'FINALIZED',
                createdAt: new Date(),
              }),
            },
          };
          return fn(tx);
        }),
      };

      const performanceService = new HrPerformanceService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const cycles = await performanceService.listCycles(tenantA);
      expect(cycles[0]!._count?.reviews).toBe(7);

      const finalized = await performanceService.finalizeReview(
        tenantA,
        'rev-fin-1',
        { overallScore: 90, overallRating: 'OUTSTANDING' },
        { userId: 'hm-1', tenantId: tenantA, role: 'HEADMASTER' },
      );
      expect(finalized.status).toBe('FINALIZED');

      await expect(
        performanceService.finalizeReview(
          tenantA,
          'rev-fin-1',
          { overallScore: 90 },
          teacherAPrincipal,
        ),
      ).rejects.toThrow(/Only HR managers or Principals can finalize reviews/i);
    });
  });

  describe('HR Permission Guard & Cloud Storage Retrieval', () => {
    it('allows HEADMASTER to manage HR, leave approvals, and performance while blocking TEACHER', () => {
      const makeGuard = (requiredPerm: string) => {
        const mockReflector = {
          getAllAndOverride: vi
            .fn()
            .mockImplementation((key: string) =>
              key === HR_PERMISSION_KEY ? requiredPerm : undefined,
            ),
        };
        return new HrPermissionGuard(mockReflector as any);
      };

      const makeContext = (role: string) =>
        ({
          getHandler: () => () => undefined,
          getClass: () => class {},
          switchToHttp: () => ({
            getRequest: () => ({
              user: { userId: 'u-1', tenantId: tenantA, role },
            }),
          }),
        }) as any;

      expect(makeGuard('hr.manage').canActivate(makeContext('HEADMASTER'))).toBe(true);
      expect(makeGuard('leave.approve').canActivate(makeContext('HEADMASTER'))).toBe(true);
      expect(makeGuard('performance.manage').canActivate(makeContext('HEADMASTER'))).toBe(true);

      expect(makeGuard('hr.manage').canActivate(makeContext('TEACHER'))).toBe(false);
      expect(makeGuard('leave.approve').canActivate(makeContext('TEACHER'))).toBe(false);
    });

    it('retrieves HR document from StorageService (Cloudflare R2) and verifies checksum', async () => {
      const docId = 'doc-r2-1';
      const pdfBytes = Buffer.from('%PDF-1.4 sample document bytes');
      const checksumSha256 = crypto.createHash('sha256').update(pdfBytes).digest('hex');

      const mockStorageService: Partial<StorageService> = {
        getBuffer: vi.fn().mockResolvedValue({ buffer: pdfBytes, mimeType: 'application/pdf' }),
      };

      mockTenantDb = {
        run: vi.fn(async (_tId, fn: any) => {
          const tx = {
            hrDocument: {
              findFirst: vi.fn().mockResolvedValue({
                id: docId,
                tenantId: tenantA,
                staffProfileId: staffAId,
                documentType: 'APPOINTMENT_LETTER',
                title: 'Appointment Letter',
                fileName: 'appointment.pdf',
                storageKey: 'abc-123.pdf',
                mimeType: 'application/pdf',
                checksumSha256,
              }),
            },
            hrDocumentAccessLog: {
              create: vi.fn().mockResolvedValue({ id: 'log-1' }),
            },
          };
          return fn(tx);
        }),
      };

      const docService = new HrDocumentService(
        mockTenantDb as TenantDbService,
        mockConfigService as ConfigService,
        mockAuditService as AuditService,
        mockCipherService as CipherService,
        mockStorageService as StorageService,
      );

      const expiresAt = Date.now() + 60000;
      const sig = crypto
        .createHmac('sha256', 'test-hr-secret-key-min-32-chars-long')
        .update(`${tenantA}:${docId}:${userAId}:${expiresAt}`)
        .digest('hex');
      const token = `${tenantA}:${userAId}:${expiresAt}:${sig}`;

      const result = await docService.verifyAndRetrieveDocument(docId, token, '127.0.0.1');
      expect(result.buffer.equals(pdfBytes)).toBe(true);
      expect(result.mimeType).toBe('application/pdf');
      expect(mockStorageService.getBuffer).toHaveBeenCalledWith(
        tenantA,
        `${tenantA}/hr-documents/abc-123.pdf`,
      );
    });

    it('enriches leave applications with staffName and employeeId', async () => {
      mockTenantDb = {
        run: vi.fn(async (_tId, fn: any) => {
          const tx = {
            hrLeaveApplication: {
              count: vi.fn().mockResolvedValue(1),
              findMany: vi.fn().mockResolvedValue([
                {
                  id: 'lv-1',
                  tenantId: tenantA,
                  staffProfileId: staffAId,
                  staffProfile: {
                    id: staffAId,
                    employeeId: 'EMP-301',
                    metadata: { fullName: 'Mawlana Tariq' },
                  },
                  leaveTypeId: 'lt-1',
                  leaveType: { name: 'Casual Leave' },
                  startDate: new Date('2026-12-15'),
                  endDate: new Date('2026-12-16'),
                  totalDays: 2,
                  reason: 'Family program',
                  status: 'PENDING_APPROVAL',
                  currentApprovalLevel: 1,
                  totalApprovalLevels: 2,
                  createdAt: new Date(),
                  approvals: [],
                },
              ]),
            },
          };
          return fn(tx);
        }),
      };

      const leaveService = new HrLeaveService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const res = await leaveService.listLeaveApplications(
        tenantA,
        { page: 1, limit: 20 },
        hrManagerPrincipal,
      );
      expect(res.data[0]!.staffName).toBe('Mawlana Tariq');
      expect(res.data[0]!.employeeId).toBe('EMP-301');
    });
  });
});
