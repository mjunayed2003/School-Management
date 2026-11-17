import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { AuditService } from '../../../core/audit/audit.service.js';
import type { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import type { ConfigService } from '../../../core/config/config.service.js';
import { AdmissionsService } from '../services/admissions.service.js';
import { AdmissionFileService } from '../services/admission-file.service.js';
import { AntiBotService } from '../services/anti-bot.service.js';
import { MeritEngineService } from '../services/merit-engine.service.js';
import { AdmissionPermissionGuard } from '../guards/admission-permission.guard.js';

describe('Admissions Module Security, Workflow & Resilience Test Suite', () => {
  const TENANT_A = '11111111-1111-4111-a111-111111111111';
  const TENANT_B = '22222222-2222-4222-a222-222222222222';

  const PRINCIPAL_ADMIN: AuthenticatedPrincipal = {
    userId: '33333333-3333-4333-a333-333333333333',
    tenantId: TENANT_A,
    role: 'ADMIN',
  };

  const PRINCIPAL_STUDENT: AuthenticatedPrincipal = {
    userId: '55555555-5555-4555-a555-555555555555',
    tenantId: TENANT_A,
    role: 'STUDENT',
  };

  const YEAR_ID = '66666666-6666-4666-a666-666666666666';
  const LEVEL_ID = '77777777-7777-4777-a777-777777777777';
  const SECTION_ID = '88888888-8888-4888-a888-888888888888';
  const CYCLE_ID = '99999999-9999-4999-a999-999999999999';

  let dbCycles: any[] = [];
  let dbApplications: any[] = [];
  let dbDocuments: any[] = [];
  let dbWorkflowLogs: any[] = [];
  let dbMeritLists: any[] = [];
  let dbAuditLogs: any[] = [];
  let dbStudents: any[] = [];
  let dbGuardians: any[] = [];

  let mockTenantDb: TenantDbService;
  let mockAuditService: AuditService;
  let mockFieldEncryption: FieldEncryptionService;
  let mockConfigService: ConfigService;
  let mockStudentsPublicService: any;
  let mockGuardiansPublicService: any;
  let mockFeePublicApi: any;

  let fileService: AdmissionFileService;
  let antiBotService: AntiBotService;
  let meritEngine: MeritEngineService;
  let service: AdmissionsService;

  beforeEach(() => {
    dbCycles = [
      {
        id: CYCLE_ID,
        tenantId: TENANT_A,
        academicYearId: YEAR_ID,
        levelId: LEVEL_ID,
        name: 'Class 6 Admission 2026',
        nameBn: 'ষষ্ঠ শ্রেণি ভর্তি ২০২৬',
        openDate: new Date('2026-01-01T00:00:00Z'),
        closeDate: new Date('2026-12-31T23:59:59Z'),
        seatCount: 2,
        applicationFee: 50000n, // 500 BDT
        requiredDocuments: ['BIRTH_CERTIFICATE'],
        eligibilityRules: {},
        status: 'OPEN',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      },
    ];
    dbApplications = [];
    dbDocuments = [];
    dbWorkflowLogs = [];
    dbMeritLists = [];
    dbAuditLogs = [];
    dbStudents = [];
    dbGuardians = [];

    mockConfigService = {
      get: vi.fn().mockImplementation((key: string) => {
        if (key === 'jwtAccessSecret') {
          return { unwrap: () => 'test-admissions-hmac-secret-32-chars-long' };
        }
        return null;
      }),
    } as unknown as ConfigService;

    mockAuditService = {
      record: vi.fn().mockImplementation(async (_tx, entry) => {
        dbAuditLogs.push(entry);
      }),
    } as unknown as AuditService;

    mockFieldEncryption = {
      encryptField: vi.fn().mockImplementation((val) => `ENC:${val}`),
      decryptField: vi
        .fn()
        .mockImplementation((val) => (val.startsWith('ENC:') ? val.slice(4) : val)),
      blindIndex: vi
        .fn()
        .mockImplementation((val, field) => `BIDX:${field}:${val.replace(/\s+/g, '')}`),
      maskField: vi.fn().mockImplementation((val) => `MASKED:${val}`),
    } as unknown as FieldEncryptionService;

    mockStudentsPublicService = {
      createStudent: vi.fn().mockImplementation(async (_tenantId, dto, _principal) => {
        const student = {
          id: `stu_${dbStudents.length + 1}`,
          ...dto,
          studentCode: dto.studentCode || `STU-2026-000${dbStudents.length + 1}`,
        };
        dbStudents.push(student);
        return student;
      }),
    };

    mockGuardiansPublicService = {
      createGuardian: vi.fn().mockImplementation(async (_tenantId, dto, _principal) => {
        const guardian = {
          id: `guard_${dbGuardians.length + 1}`,
          ...dto,
        };
        dbGuardians.push(guardian);
        return guardian;
      }),
    };

    mockFeePublicApi = {
      calculateStudentFees: vi.fn().mockResolvedValue({
        grossTotal: 50000n,
        netTotal: 50000n,
        totalDiscount: 0n,
        fineAmount: 0n,
        items: [],
      }),
    };

    const mockDb: any = {
      run: vi.fn().mockImplementation(async (tenantId: string, callback: any) => {
        const tx = {
          academicYear: {
            findFirst: vi.fn().mockResolvedValue({ id: YEAR_ID, name: '2026' }),
          },
          level: {
            findFirst: vi.fn().mockResolvedValue({ id: LEVEL_ID, name: 'Class 6' }),
          },
          section: {
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              if (where.id === SECTION_ID) {
                return { id: SECTION_ID, name: 'Section A', levelId: LEVEL_ID };
              }
              return null;
            }),
          },
          studentEnrollment: {
            count: vi.fn().mockResolvedValue(0),
          },
          userRole: {
            count: vi.fn().mockResolvedValue(0),
          },
          admissionCycle: {
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const record = {
                id: `cycle_${dbCycles.length + 1}`,
                ...data,
                createdAt: new Date(),
                updatedAt: new Date(),
                deletedAt: null,
              };
              dbCycles.push(record);
              return record;
            }),
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                dbCycles.find((c) => {
                  if (c.tenantId !== tenantId) return false;
                  if (where.id && c.id !== where.id) return false;
                  if (where.status && c.status !== where.status) return false;
                  if (where.deletedAt === null && c.deletedAt !== null) return false;
                  return true;
                }) ?? null
              );
            }),
            findMany: vi.fn().mockImplementation(async ({ where }: any) => {
              return dbCycles.filter((c) => {
                if (c.tenantId !== tenantId) return false;
                if (where?.status && c.status !== where.status) return false;
                if (where?.deletedAt === null && c.deletedAt !== null) return false;
                return true;
              });
            }),
            update: vi.fn().mockImplementation(async ({ where, data }: any) => {
              const rec = dbCycles.find(
                (c) => c.tenantId === tenantId && c.id === where.tenantId_id.id,
              );
              if (!rec) throw new NotFoundException();
              Object.assign(rec, data);
              return rec;
            }),
          },
          admissionApplication: {
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const record = {
                id: `app_${dbApplications.length + 1}`,
                ...data,
                createdAt: new Date(),
                updatedAt: new Date(),
                deletedAt: null,
              };
              dbApplications.push(record);
              return record;
            }),
            findFirst: vi.fn().mockImplementation(async ({ where, include }: any) => {
              const found = dbApplications.find((a) => {
                if (a.tenantId !== tenantId) return false;
                if (where.id && a.id !== where.id) return false;
                if (where.trackingCode && a.trackingCode !== where.trackingCode) return false;
                if (where.deletedAt === null && a.deletedAt !== null) return false;
                return true;
              });
              if (!found) return null;
              const res = { ...found };
              if (include?.cycle) {
                const cycle = dbCycles.find(
                  (c) => c.tenantId === tenantId && c.id === found.cycleId,
                );
                res.cycle = cycle
                  ? { ...cycle }
                  : {
                      id: found.cycleId,
                      name: 'Class 6 Admission 2026',
                      levelId: LEVEL_ID,
                      academicYearId: YEAR_ID,
                    };
              }
              if (include?.workflowLogs) {
                res.workflowLogs = dbWorkflowLogs
                  .filter((w) => w.applicationId === found.id)
                  .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
              }
              return res;
            }),
            findMany: vi.fn().mockImplementation(async ({ where }: any) => {
              return dbApplications.filter((a) => {
                if (a.tenantId !== tenantId) return false;
                if (where?.cycleId && a.cycleId !== where.cycleId) return false;
                if (where?.status && a.status !== where.status) return false;
                if (where?.deletedAt === null && a.deletedAt !== null) return false;
                return true;
              });
            }),
            update: vi.fn().mockImplementation(async ({ where, data }: any) => {
              const rec = dbApplications.find(
                (a) => a.tenantId === tenantId && a.id === where.tenantId_id.id,
              );
              if (!rec) throw new NotFoundException();
              Object.assign(rec, data);
              return rec;
            }),
            updateMany: vi.fn().mockImplementation(async ({ where, data }: any) => {
              let count = 0;
              for (const a of dbApplications) {
                if (a.tenantId !== tenantId) continue;
                if (where.id && a.id !== where.id) continue;
                if (where.status?.in && !where.status.in.includes(a.status)) continue;
                Object.assign(a, data);
                count++;
              }
              return { count };
            }),
          },
          admissionDocument: {
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const record = {
                id: `doc_${dbDocuments.length + 1}`,
                ...data,
                createdAt: new Date(),
                updatedAt: new Date(),
                deletedAt: null,
              };
              dbDocuments.push(record);
              return record;
            }),
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                dbDocuments.find((d) => {
                  if (d.tenantId !== tenantId) return false;
                  if (where.id && d.id !== where.id) return false;
                  if (where.deletedAt === null && d.deletedAt !== null) return false;
                  return true;
                }) ?? null
              );
            }),
          },
          admissionWorkflowLog: {
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const record = {
                id: `wf_${dbWorkflowLogs.length + 1}`,
                ...data,
                createdAt: new Date(),
              };
              dbWorkflowLogs.push(record);
              return record;
            }),
          },
          admissionMeritList: {
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const record = {
                id: `merit_${dbMeritLists.length + 1}`,
                ...data,
                createdAt: new Date(),
                updatedAt: new Date(),
                deletedAt: null,
              };
              dbMeritLists.push(record);
              return record;
            }),
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                dbMeritLists.find((m) => {
                  if (m.tenantId !== tenantId) return false;
                  if (where.id && m.id !== where.id) return false;
                  if (where.deletedAt === null && m.deletedAt !== null) return false;
                  return true;
                }) ?? null
              );
            }),
            update: vi.fn().mockImplementation(async ({ where, data }: any) => {
              const rec = dbMeritLists.find(
                (m) => m.tenantId === tenantId && m.id === where.tenantId_id.id,
              );
              if (!rec) throw new NotFoundException();
              Object.assign(rec, data);
              return rec;
            }),
          },
        };

        return callback(tx);
      }),
      runWithTenant: vi.fn().mockImplementation(async (tenantId: string, callback: any) => {
        return mockDb.run(tenantId, callback);
      }),
    };

    mockTenantDb = mockDb as TenantDbService;

    fileService = new AdmissionFileService(mockConfigService);
    antiBotService = new AntiBotService();
    meritEngine = new MeritEngineService();

    service = new AdmissionsService(
      mockTenantDb,
      mockFieldEncryption,
      mockAuditService,
      antiBotService,
      fileService,
      meritEngine,
      mockStudentsPublicService,
      mockGuardiansPublicService,
      mockFeePublicApi,
    );
  });

  // ============================================================================
  // 1. Anti-Bot Hook & Honeypot Defenses
  // ============================================================================
  describe('1. Anti-Bot Hook & Honeypot Defenses', () => {
    it('rejects automated submissions when hidden honeypot field is filled', async () => {
      await expect(
        service.publicApply(
          TENANT_A,
          {
            cycleId: CYCLE_ID,
            nameEn: 'Bot Candidate',
            nameBn: 'বট প্রার্থী',
            dateOfBirth: '2012-05-10',
            gender: 'MALE',
            birthRegNo: '20121234567890123',
            guardianNameEn: 'Bot Father',
            guardianRelationship: 'FATHER',
            guardianPhone: '01711223344',
            hpWebsite: 'https://spam-bot.example.com', // Honeypot filled
          },
          '198.51.100.1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects invalid or suspicious bot token in verification hook', async () => {
      await expect(
        service.publicApply(
          TENANT_A,
          {
            cycleId: CYCLE_ID,
            nameEn: 'Bot Candidate',
            nameBn: 'বট প্রার্থী',
            dateOfBirth: '2012-05-10',
            gender: 'MALE',
            birthRegNo: '20121234567890123',
            guardianNameEn: 'Bot Father',
            guardianRelationship: 'FATHER',
            guardianPhone: '01711223344',
            botToken: 'invalid-bot-payload',
          },
          '198.51.100.1',
        ),
      ).rejects.toThrow(/Anti-bot verification failed/);
    });
  });

  // ============================================================================
  // 2. Tracking Code & Status Check Second Factor
  // ============================================================================
  describe('2. Tracking Code & Status Check Second Factor', () => {
    it('generates an unguessable tracking code with sufficient cryptographic entropy', () => {
      const code1 = service.generateTrackingCode(2026);
      const code2 = service.generateTrackingCode(2026);

      expect(code1).toMatch(/^ADM-2026-[0-9A-F]{8}$/);
      expect(code2).toMatch(/^ADM-2026-[0-9A-F]{8}$/);
      expect(code1).not.toBe(code2);
    });

    it('successfully submits public application and encrypts sensitive PII', async () => {
      const result = await service.publicApply(
        TENANT_A,
        {
          cycleId: CYCLE_ID,
          nameEn: 'Rahim Uddin',
          nameBn: 'রহিম উদ্দিন',
          dateOfBirth: '2012-05-15',
          gender: 'MALE',
          birthRegNo: '20121234567890123',
          guardianNameEn: 'Karim Uddin',
          guardianRelationship: 'FATHER',
          guardianPhone: '01711998877',
        },
        '203.0.113.10',
      );

      expect(result.trackingCode).toMatch(/^ADM-\d{4}-[0-9A-F]{8}$/);
      expect(result.status).toBe('SUBMITTED');
      expect(result.applicantNameEn).toBe('Rahim Uddin');

      // Verify DB application encrypted
      const app = dbApplications[0];
      expect(app.birthRegNo).toBe('ENC:20121234567890123');
      expect(app.guardianPhone).toBe('ENC:01711998877');
      expect(app.guardianPhoneLast4).toBe('8877');

      // Verify initial workflow log
      expect(dbWorkflowLogs[0].toStatus).toBe('SUBMITTED');

      // Verify audit record
      expect(dbAuditLogs.some((l) => l.action === 'ADMISSION_APPLICATION_SUBMITTED')).toBe(true);
    });

    it('status check fails when 2nd factor (guardian phone last 4 digits) is incorrect', async () => {
      const submitted = await service.publicApply(
        TENANT_A,
        {
          cycleId: CYCLE_ID,
          nameEn: 'Fatema Khatun',
          nameBn: 'ফাতেমা খাতুন',
          dateOfBirth: '2013-08-20',
          gender: 'FEMALE',
          birthRegNo: '20131234567890124',
          guardianNameEn: 'Abdul Malek',
          guardianRelationship: 'FATHER',
          guardianPhone: '01811223344',
        },
        '203.0.113.11',
      );

      // Attempt status check with wrong phone last 4 digits
      await expect(
        service.publicStatusCheck(TENANT_A, {
          trackingCode: submitted.trackingCode,
          phoneLast4: '9999', // Incorrect
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('status check succeeds with correct 2nd factor and returns minimal non-sensitive data', async () => {
      const submitted = await service.publicApply(
        TENANT_A,
        {
          cycleId: CYCLE_ID,
          nameEn: 'Sumon Ahmed',
          nameBn: 'সুমন আহমেদ',
          dateOfBirth: '2012-10-10',
          gender: 'MALE',
          birthRegNo: '20121234567890125',
          guardianNameEn: 'Kabir Ahmed',
          guardianRelationship: 'FATHER',
          guardianPhone: '01911334455',
        },
        '203.0.113.12',
      );

      const statusRes = await service.publicStatusCheck(TENANT_A, {
        trackingCode: submitted.trackingCode,
        phoneLast4: '4455', // Correct
      });

      expect(statusRes.trackingCode).toBe(submitted.trackingCode);
      expect(statusRes.status).toBe('SUBMITTED');
      expect(statusRes.applicantNameEn).toBe('Sumon Ahmed');

      // Verify no PII leak in status check response
      expect((statusRes as any).guardianPhone).toBeUndefined();
      expect((statusRes as any).guardianNid).toBeUndefined();
      expect((statusRes as any).birthRegNo).toBeUndefined();
    });
  });

  // ============================================================================
  // 3. Workflow State Machine & Transition Rules
  // ============================================================================
  describe('3. Workflow State Machine & Transition Rules', () => {
    it('blocks illegal status transitions (e.g. SUBMITTED directly to ENROLLED)', async () => {
      const app = await service.publicApply(TENANT_A, {
        cycleId: CYCLE_ID,
        nameEn: 'Direct Enrollee',
        nameBn: 'সরাসরি ভর্তি',
        dateOfBirth: '2012-01-01',
        gender: 'MALE',
        birthRegNo: '20121234567890126',
        guardianNameEn: 'Guardian',
        guardianRelationship: 'FATHER',
        guardianPhone: '01711000000',
      });

      const application = dbApplications.find((a) => a.trackingCode === app.trackingCode);

      await expect(
        service.updateApplicationStatus(
          TENANT_A,
          application.id,
          { toStatus: 'ENROLLED' },
          PRINCIPAL_ADMIN,
        ),
      ).rejects.toThrow(/Invalid workflow transition from SUBMITTED to ENROLLED/);
    });

    it('allows valid sequential transitions and logs every step with actor and note', async () => {
      const app = await service.publicApply(TENANT_A, {
        cycleId: CYCLE_ID,
        nameEn: 'Valid Candidate',
        nameBn: 'বৈধ প্রার্থী',
        dateOfBirth: '2012-02-02',
        gender: 'MALE',
        birthRegNo: '20121234567890127',
        guardianNameEn: 'Father',
        guardianRelationship: 'FATHER',
        guardianPhone: '01711111111',
      });

      const application = dbApplications.find((a) => a.trackingCode === app.trackingCode);

      // Transition: SUBMITTED -> UNDER_REVIEW
      await service.updateApplicationStatus(
        TENANT_A,
        application.id,
        { toStatus: 'UNDER_REVIEW', note: 'Documents verified by clerk' },
        PRINCIPAL_ADMIN,
      );
      expect(application.status).toBe('UNDER_REVIEW');

      // Transition: UNDER_REVIEW -> TEST_SCHEDULED
      await service.updateApplicationStatus(
        TENANT_A,
        application.id,
        { toStatus: 'TEST_SCHEDULED', note: 'Room 204 at 10 AM' },
        PRINCIPAL_ADMIN,
      );
      expect(application.status).toBe('TEST_SCHEDULED');

      // Enter marks transitions to TEST_RESULT_ENTERED
      await service.enterTestMarks(
        TENANT_A,
        application.id,
        { testMarks: 85, testVenue: 'Room 204', testRollNumber: 'ADM-ROLL-01' },
        PRINCIPAL_ADMIN,
      );
      expect(application.status).toBe('TEST_RESULT_ENTERED');
      expect(Number(application.testMarks)).toBe(85);

      // Verify all workflow logs recorded
      const logs = dbWorkflowLogs.filter((w) => w.applicationId === application.id);
      expect(logs.length).toBeGreaterThanOrEqual(4);
    });
  });

  // ============================================================================
  // 4. Merit List Generation & Freezing Immutability
  // ============================================================================
  describe('4. Merit List Generation & Freezing Immutability', () => {
    it('generates ranked merit list with configured weights, quotas, and tie-breakers', async () => {
      // Create 3 candidates
      const candA = {
        applicationId: 'cand_A',
        trackingCode: 'ADM-2026-A1',
        applicantNameEn: 'Top Candidate',
        testMarks: 90,
        previousGpa: 5.0,
        dateOfBirth: new Date('2012-01-01'),
      };
      const candB = {
        applicationId: 'cand_B',
        trackingCode: 'ADM-2026-B1',
        applicantNameEn: 'Second Candidate',
        testMarks: 80,
        previousGpa: 4.5,
        dateOfBirth: new Date('2012-05-01'),
      };
      const candC = {
        applicationId: 'cand_C',
        trackingCode: 'ADM-2026-C1',
        applicantNameEn: 'Third Candidate (Waitlisted)',
        testMarks: 70,
        previousGpa: 4.0,
        dateOfBirth: new Date('2012-08-01'),
      };

      const rankings = meritEngine.calculateMeritRankings([candA, candB, candC], {
        testWeight: 70,
        previousGpaWeight: 30,
        seatCount: 2, // 2 seats: Cand A and B selected, Cand C waitlisted
      });

      expect(rankings[0]!.applicationId).toBe('cand_A');
      expect(rankings[0]!.selectionStatus).toBe('SELECTED');
      expect(rankings[1]!.applicationId).toBe('cand_B');
      expect(rankings[1]!.selectionStatus).toBe('SELECTED');
      expect(rankings[2]!.applicationId).toBe('cand_C');
      expect(rankings[2]!.selectionStatus).toBe('WAITLISTED');
    });

    it('freezes merit list and enforces immutability without mandatory reason', async () => {
      const meritList = await service.generateMeritList(
        TENANT_A,
        {
          cycleId: CYCLE_ID,
          listTitle: 'Final Merit List 2026',
        },
        PRINCIPAL_ADMIN,
      );

      expect(meritList.isFrozen).toBe(false);

      // Freeze list
      const frozen = await service.freezeMeritList(TENANT_A, meritList.id, PRINCIPAL_ADMIN);
      expect(frozen.isFrozen).toBe(true);

      // Attempting to freeze again throws conflict
      await expect(
        service.freezeMeritList(TENANT_A, meritList.id, PRINCIPAL_ADMIN),
      ).rejects.toThrow(ConflictException);

      // Attempting to unfreeze without sufficient explanation (<10 chars) rejected
      await expect(
        service.unfreezeMeritList(
          TENANT_A,
          {
            listId: meritList.id,
            reason: 'Mistake', // Only 7 chars
          },
          PRINCIPAL_ADMIN,
        ),
      ).rejects.toThrow(BadRequestException);

      // Unfreeze with valid detailed reason succeeds and is audited
      const unfrozen = await service.unfreezeMeritList(
        TENANT_A,
        {
          listId: meritList.id,
          reason:
            'Correcting quota allocation calculation error per admission committee resolution #14',
        },
        PRINCIPAL_ADMIN,
      );
      expect(unfrozen.isFrozen).toBe(false);
      expect(dbAuditLogs.some((l) => l.action === 'ADMISSION_MERIT_LIST_UNFROZEN')).toBe(true);
    });
  });

  // ============================================================================
  // 5. Transactional Enrollment & Domain Service Integration
  // ============================================================================
  describe('5. Transactional Enrollment & Domain Service Integration', () => {
    it('creates student, guardian and enrollment records through domain public API (no raw inserts)', async () => {
      const app = await service.publicApply(TENANT_A, {
        cycleId: CYCLE_ID,
        nameEn: 'Enrolling Student',
        nameBn: 'ভর্তিকৃত ছাত্র',
        dateOfBirth: '2012-06-15',
        gender: 'MALE',
        birthRegNo: '20121234567890128',
        guardianNameEn: 'Parent Guardian',
        guardianRelationship: 'FATHER',
        guardianPhone: '01711224466',
      });

      const application = dbApplications.find((a) => a.trackingCode === app.trackingCode);

      // Advance to SELECTED
      application.status = 'SELECTED';

      const enrollRes = await service.enrollApplicant(
        TENANT_A,
        application.id,
        {
          sectionId: SECTION_ID,
          rollNumber: '1',
          calculateFeeBreakdown: true,
        },
        PRINCIPAL_ADMIN,
      );

      // Verify domain services invoked
      expect(mockStudentsPublicService.createStudent).toHaveBeenCalled();
      expect(mockGuardiansPublicService.createGuardian).toHaveBeenCalled();

      // Verify records created
      expect(dbStudents.length).toBe(1);
      expect(dbGuardians.length).toBe(1);
      expect(enrollRes.student.studentCode).toBeDefined();

      // Verify application status updated to ENROLLED
      expect(application.status).toBe('ENROLLED');
      expect(application.enrolledStudentId).toBe(enrollRes.student.id);

      // Verify audit record
      expect(dbAuditLogs.some((l) => l.action === 'ADMISSION_APPLICANT_ENROLLED')).toBe(true);
    });

    it('rejects enrollment if target section does not exist (all or nothing)', async () => {
      const app = await service.publicApply(TENANT_A, {
        cycleId: CYCLE_ID,
        nameEn: 'Rollback Candidate',
        nameBn: 'রোলব্যাক প্রার্থী',
        dateOfBirth: '2012-07-15',
        gender: 'MALE',
        birthRegNo: '20121234567890129',
        guardianNameEn: 'Guardian',
        guardianRelationship: 'FATHER',
        guardianPhone: '01711335577',
      });

      const application = dbApplications.find((a) => a.trackingCode === app.trackingCode);
      application.status = 'SELECTED';

      // Section ID that does not exist
      await expect(
        service.enrollApplicant(
          TENANT_A,
          application.id,
          {
            sectionId: '99999999-9999-4999-a999-999999999999',
          },
          PRINCIPAL_ADMIN,
        ),
      ).rejects.toThrow(NotFoundException);

      // Verify zero students created
      expect(dbStudents.length).toBe(0);
      expect(application.status).toBe('SELECTED');
    });
  });

  // ============================================================================
  // 6. File Upload Security & Signed URLs
  // ============================================================================
  describe('6. File Upload Security & Signed URLs', () => {
    it('rejects path traversal attempts in uploaded filename', () => {
      const pdfBytes = Buffer.from('%PDF-1.4 sample content', 'utf8').toString('base64');

      expect(() => {
        fileService.processAndStoreDocument(
          TENANT_A,
          'BIRTH_CERTIFICATE',
          '../../../etc/passwd',
          pdfBytes,
        );
      }).toThrowError(/Invalid filename path traversal attempt/);
    });

    it('rejects active script tags and HTML injections embedded in files', () => {
      const evilPdf = Buffer.from('%PDF-1.4 <script>alert("XSS")</script>', 'utf8').toString(
        'base64',
      );

      expect(() => {
        fileService.processAndStoreDocument(TENANT_A, 'BIRTH_CERTIFICATE', 'exploit.pdf', evilPdf);
      }).toThrowError(/Embedded active content\/HTML scripts are forbidden/);
    });

    it('rejects files with invalid or disallowed magic bytes', () => {
      const fakeDoc = Buffer.from(
        'This is a plain text file pretending to be a PDF',
        'utf8',
      ).toString('base64');

      expect(() => {
        fileService.processAndStoreDocument(TENANT_A, 'BIRTH_CERTIFICATE', 'fake.pdf', fakeDoc);
      }).toThrowError(/Invalid or disallowed file content/);
    });

    it('serves valid document via signed URL and blocks tampered signature or cross-tenant access', () => {
      const validPdfBuffer = Buffer.from('%PDF-1.5 test document content', 'utf8');
      const validPdfBase64 = validPdfBuffer.toString('base64');

      const stored = fileService.processAndStoreDocument(
        TENANT_A,
        'BIRTH_CERTIFICATE',
        'valid-doc.pdf',
        validPdfBase64,
      );

      const signedUrl = fileService.generateSignedDocumentUrl(
        TENANT_A,
        stored.storagePath,
        60, // 60 seconds
      );

      // Extract signature and expiry
      const urlObj = new URL(`http://localhost${signedUrl}`);
      const expiresAt = parseInt(urlObj.searchParams.get('expiresAt')!, 10);
      const sig = urlObj.searchParams.get('sig')!;

      // Valid fetch succeeds
      const result = fileService.verifyAndServeDocument(
        TENANT_A,
        stored.storagePath,
        expiresAt,
        sig,
      );
      expect(result.mimeType).toBe('application/pdf');

      // Tampered signature fails with ForbiddenException
      expect(() => {
        fileService.verifyAndServeDocument(
          TENANT_A,
          stored.storagePath,
          expiresAt,
          'badf00dbadf00d',
        );
      }).toThrow(ForbiddenException);

      // Cross-tenant access attempt fails
      expect(() => {
        fileService.verifyAndServeDocument(
          TENANT_B, // Foreign tenant
          stored.storagePath,
          expiresAt,
          sig,
        );
      }).toThrow(ForbiddenException);
    });
  });

  // ============================================================================
  // 7. Multi-Tenant Isolation & Role Authorization (403 on Missing Permissions)
  // ============================================================================
  describe('7. Multi-Tenant Isolation & Role Authorization', () => {
    it('enforces cross-tenant isolation: Tenant B cannot query or update Tenant A applications', async () => {
      const app = await service.publicApply(TENANT_A, {
        cycleId: CYCLE_ID,
        nameEn: 'Tenant A Student',
        nameBn: 'টেন্যান্ট এ ছাত্র',
        dateOfBirth: '2012-09-09',
        gender: 'MALE',
        birthRegNo: '20121234567890130',
        guardianNameEn: 'Guardian',
        guardianRelationship: 'FATHER',
        guardianPhone: '01711446688',
      });

      const application = dbApplications.find((a) => a.trackingCode === app.trackingCode);

      // Attempting to query or update under Tenant B context throws NotFoundException (never leaks presence)
      await expect(service.getApplicationById(TENANT_B, application.id)).rejects.toThrow(
        NotFoundException,
      );

      await expect(
        service.updateApplicationStatus(
          TENANT_B,
          application.id,
          { toStatus: 'UNDER_REVIEW' },
          { ...PRINCIPAL_ADMIN, tenantId: TENANT_B },
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('guard rejects unauthorized users without admission.manage or admission.review with 403', async () => {
      const mockReflector = {
        getAllAndOverride: vi.fn().mockReturnValue('manage'),
      } as unknown as Reflector;

      const guard = new AdmissionPermissionGuard(mockReflector, mockTenantDb);

      const mockStudentContext = {
        getHandler: vi.fn(),
        getClass: vi.fn(),
        switchToHttp: () => ({
          getRequest: () => ({
            user: PRINCIPAL_STUDENT,
          }),
        }),
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(mockStudentContext)).rejects.toThrow(
        /Access denied: Missing 'admission\.manage' permission/,
      );

      // Admin succeeds
      const mockAdminContext = {
        getHandler: vi.fn(),
        getClass: vi.fn(),
        switchToHttp: () => ({
          getRequest: () => ({
            user: PRINCIPAL_ADMIN,
          }),
        }),
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(mockAdminContext)).resolves.toBe(true);
    });
  });
});
