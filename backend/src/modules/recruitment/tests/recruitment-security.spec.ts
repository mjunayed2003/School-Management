import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { RecruitmentApplicantService } from '../services/recruitment-applicant.service.js';
import { RecruitmentHireService } from '../services/recruitment-hire.service.js';
import { RecruitmentRetentionService } from '../services/recruitment-retention.service.js';
import {
  RecruitmentPermissionGuard,
  RECRUITMENT_PERMISSION_KEY,
} from '../guards/recruitment-permission.guard.js';
import type { StorageService } from '../../../core/storage/storage.service.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { TeachersPublicService } from '../../teachers/teachers.public-api.js';

describe('Recruitment Module Security & Privacy Tests', () => {
  const tenantA = '11111111-1111-1111-1111-111111111111';
  const jobPostId = 'job-1111-1111-1111-111111111111';
  const applicantId = 'cand-1111-1111-1111-111111111111';
  const hrManagerId = 'hr-user-9999-9999-9999-999999999999';

  const hrPrincipal: AuthenticatedPrincipal = {
    userId: hrManagerId,
    tenantId: tenantA,
    role: 'HR_MANAGER',
  };

  let mockTenantDb: Partial<TenantDbService>;
  let mockAuditService: Partial<AuditService>;
  let mockFieldEncryption: Partial<FieldEncryptionService>;
  let mockTeachersService: Partial<TeachersPublicService>;

  beforeEach(() => {
    mockAuditService = {
      record: vi.fn().mockResolvedValue({ id: 'audit-1' } as any),
    };

    mockFieldEncryption = {
      encryptField: vi.fn((plain: string) => `cipher:${plain}`),
      decryptField: vi.fn((bundle: string) => bundle.replace('cipher:', '')),
      blindIndex: vi.fn((val: string) => `bidx:${val}`),
      maskField: vi.fn((val: string) => `***${val.slice(-4)}`),
    };

    mockTeachersService = {
      createTeacher: vi.fn().mockResolvedValue({
        id: 'teacher-new-id',
        tenantId: tenantA,
        nameBn: 'সহকারী শিক্ষক',
        nameEn: 'Assistant Teacher',
        designation: 'Assistant Teacher',
        phone: '***1234',
        status: 'ACTIVE',
      }),
    };
  });

  describe('Public Submission Anti-Bot & File Security', () => {
    it('rejects applicant submission if honeypot field is filled', async () => {
      const applicantService = new RecruitmentApplicantService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockFieldEncryption as FieldEncryptionService,
      );

      await expect(
        applicantService.submitApplication(tenantA, {
          jobPostId,
          name: 'Bot Candidate',
          email: 'bot@example.com',
          phone: '01711223344',
          highestQualification: 'M.Sc',
          experienceYears: 2,
          cvFileName: 'cv.pdf',
          cvContentBase64: Buffer.from('%PDF-1.4 test').toString('base64'),
          hpWebsite: 'https://spam-bot.site', // Honeypot filled!
        }),
      ).rejects.toThrow(/Automated submission detected \(honeypot triggered\)/i);
    });

    it('rejects CV uploads with invalid magic bytes or malicious scripts', async () => {
      mockTenantDb = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            recruitmentJobPost: {
              findFirst: vi.fn().mockResolvedValue({
                id: jobPostId,
                tenantId: tenantA,
                status: 'PUBLISHED',
                applicationDeadline: new Date('2030-01-01'),
              }),
            },
            recruitmentConfig: {
              findFirst: vi.fn().mockResolvedValue({ maxCvSizeBytes: 5242880 }),
            },
          };
          return fn(tx);
        }),
      };

      const applicantService = new RecruitmentApplicantService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockFieldEncryption as FieldEncryptionService,
      );

      // Malicious fake PDF containing executable javascript
      const maliciousBuffer = Buffer.from('<script>location.href="evil.com"</script>');

      await expect(
        applicantService.submitApplication(tenantA, {
          jobPostId,
          name: 'Script Candidate',
          email: 'script@example.com',
          phone: '01711223344',
          highestQualification: 'B.Sc',
          experienceYears: 1,
          cvFileName: 'resume.pdf',
          cvContentBase64: maliciousBuffer.toString('base64'),
        }),
      ).rejects.toThrow(/Invalid CV format\. Only PDF and DOCX files are permitted/i);
    });
  });

  describe('Confidential Interview Notes Scoping', () => {
    it('forbids unauthorized non-staff roles from reading interview notes', async () => {
      mockTenantDb = {
        run: vi.fn(async (tId, fn: any) => fn({})),
      };

      const applicantService = new RecruitmentApplicantService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockFieldEncryption as FieldEncryptionService,
      );

      const guardianPrincipal: AuthenticatedPrincipal = {
        userId: 'guardian-user-1111',
        tenantId: tenantA,
        role: 'GUARDIAN',
      };

      await expect(
        applicantService.listInterviewNotes(tenantA, applicantId, guardianPrincipal),
      ).rejects.toThrow(/You do not have access to confidential interview notes/i);
    });
  });

  describe('Applicant Data Retention & Anonymization', () => {
    it('anonymizes expired applicants, redacts PII, and purges CV files', async () => {
      const expiredCandidateId = 'exp-cand-1111-1111-1111-111111111111';
      const storageKey = 'expired-cv-test.pdf';

      // Create a temporary expired CV file on disk
      const tempDir = path.resolve(process.cwd(), 'uploads', tenantA, 'recruitment-cvs');
      if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
      fs.writeFileSync(path.join(tempDir, storageKey), Buffer.from('%PDF-1.4 sample'));

      const updateApplicantMock = vi.fn().mockResolvedValue({});
      const deleteNotesMock = vi.fn().mockResolvedValue({});

      mockTenantDb = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            recruitmentConfig: {
              findFirst: vi.fn().mockResolvedValue({ retentionMonths: 12, autoAnonymize: true }),
            },
            recruitmentApplicant: {
              findMany: vi.fn().mockResolvedValue([
                {
                  id: expiredCandidateId,
                  tenantId: tenantA,
                  cvStorageKey: storageKey,
                  isAnonymized: false,
                },
              ]),
              update: updateApplicantMock,
            },
            recruitmentInterviewNote: {
              deleteMany: deleteNotesMock,
            },
          };
          return fn(tx);
        }),
      };

      const retentionService = new RecruitmentRetentionService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
      );

      const result = await retentionService.anonymizeExpiredApplicants(tenantA);

      expect(result.anonymizedCount).toBe(1);
      expect(updateApplicantMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: '[ANONYMIZED APPLICANT]',
            email: 'redacted@anonymized.local',
            phoneCipher: 'ANONYMIZED',
            isAnonymized: true,
          }),
        }),
      );
      expect(deleteNotesMock).toHaveBeenCalledWith({
        where: { tenantId: tenantA, applicantId: expiredCandidateId },
      });

      // Confirm file unlinked
      expect(fs.existsSync(path.join(tempDir, storageKey))).toBe(false);
    });
  });

  describe('Atomic Hire Conversion', () => {
    it('atomically creates staff profile, teacher, and updates applicant stage', async () => {
      const applicantMock = {
        id: applicantId,
        tenantId: tenantA,
        jobPostId,
        applicantNumber: 'APP-202506-001',
        name: 'John Doe',
        email: 'john@example.com',
        phoneCipher: 'cipher:01711223344',
        highestQualification: 'M.Ed',
        stage: 'OFFER_ACCEPTED',
        jobPost: {
          id: jobPostId,
          department: 'Science',
          designation: 'Senior Physics Teacher',
          titleBn: 'পদার্থবিজ্ঞান শিক্ষক',
          vacancyCount: 1,
        },
      };

      const createStaffProfileMock = vi.fn().mockResolvedValue({
        id: 'staff-profile-new-id',
        employeeId: 'EMP-PHY-01',
      });
      const updateApplicantMock = vi.fn().mockResolvedValue({});
      const updateJobPostMock = vi.fn().mockResolvedValue({});

      mockTenantDb = {
        run: vi.fn(async (tId, fn: any) => {
          const tx = {
            recruitmentApplicant: {
              findFirst: vi.fn().mockResolvedValue(applicantMock),
              update: updateApplicantMock,
            },
            hrStaffProfile: {
              findFirst: vi.fn().mockResolvedValue(null), // Unique employeeId
              create: createStaffProfileMock,
            },
            hrServiceRecord: {
              create: vi.fn().mockResolvedValue({}),
            },
            recruitmentJobPost: {
              update: updateJobPostMock,
            },
          };
          return fn(tx);
        }),
      };

      const hireService = new RecruitmentHireService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockFieldEncryption as FieldEncryptionService,
        mockTeachersService as TeachersPublicService,
      );

      const res = await hireService.convertApplicantToHire(
        tenantA,
        applicantId,
        {
          employeeId: 'EMP-PHY-01',
          employmentType: 'PERMANENT',
          joiningDate: '2025-07-01',
          isTeacher: true,
          subjects: ['Physics'],
        },
        hrPrincipal,
      );

      expect(res.employeeId).toBe('EMP-PHY-01');
      expect(mockTeachersService.createTeacher).toHaveBeenCalledWith(
        tenantA,
        expect.objectContaining({
          nameEn: 'John Doe',
          designation: 'Senior Physics Teacher',
        }),
        hrPrincipal,
      );
      expect(createStaffProfileMock).toHaveBeenCalled();
      expect(updateApplicantMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            stage: 'HIRED',
            hiredStaffProfileId: 'staff-profile-new-id',
          }),
        }),
      );
      expect(updateJobPostMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { vacancyCount: { decrement: 1 } },
        }),
      );
    });
  });

  describe('Recruitment Guard & Cloud Storage CV Retrieval', () => {
    it('allows HEADMASTER to manage recruitment while denying TEACHER', () => {
      const makeGuard = (requiredPerm: string) => {
        const mockReflector = {
          getAllAndOverride: vi
            .fn()
            .mockImplementation((key: string) =>
              key === RECRUITMENT_PERMISSION_KEY ? requiredPerm : undefined,
            ),
        };
        return new RecruitmentPermissionGuard(mockReflector as any);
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

      expect(makeGuard('recruitment.manage').canActivate(makeContext('HEADMASTER'))).toBe(true);
      expect(makeGuard('recruitment.manage').canActivate(makeContext('TEACHER'))).toBe(false);
    });

    it('retrieves applicant CV from StorageService (Cloudflare R2) when active', async () => {
      const pdfBytes = Buffer.from('%PDF-1.4 resume bytes');
      const mockStorageService: Partial<StorageService> = {
        getBuffer: vi.fn().mockResolvedValue({ buffer: pdfBytes, mimeType: 'application/pdf' }),
      };

      mockTenantDb = {
        run: vi.fn(async (_tId, fn: any) => {
          const tx = {
            recruitmentApplicant: {
              findFirst: vi.fn().mockResolvedValue({
                id: applicantId,
                tenantId: tenantA,
                cvStorageKey: 'cv-abc.pdf',
                cvMimeType: 'application/pdf',
                cvFileName: 'candidate-cv.pdf',
                isAnonymized: false,
              }),
            },
          };
          return fn(tx);
        }),
      };

      const applicantService = new RecruitmentApplicantService(
        mockTenantDb as TenantDbService,
        mockAuditService as AuditService,
        mockFieldEncryption as FieldEncryptionService,
        mockStorageService as StorageService,
      );

      const res = await applicantService.retrieveCv(tenantA, applicantId, hrPrincipal);
      expect(res.buffer.equals(pdfBytes)).toBe(true);
      expect(res.fileName).toBe('candidate-cv.pdf');
      expect(mockStorageService.getBuffer).toHaveBeenCalledWith(
        tenantA,
        `${tenantA}/recruitment-cvs/cv-abc.pdf`,
      );
    });
  });
});
