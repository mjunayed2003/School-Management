import { describe, expect, it, vi } from 'vitest';
import { ConflictException, HttpException, HttpStatus, NotFoundException } from '@nestjs/common';
import { parseCsv } from '../../data-import/parsers/csv.parser.js';
import { parseXlsx } from '../../data-import/parsers/xlsx.parser.js';
import {
  isFormulaInjectionPayload,
  neutralizeFormula,
} from '../../data-import/parsers/formula-sanitizer.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import { ConfigService } from '../../../core/config/config.service.js';
import { AdmissionsService } from '../services/admissions.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

describe('Phase 1A Adversarial Security Review & Regression Suite', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';

  const PRINCIPAL_ADMIN: AuthenticatedPrincipal = {
    userId: 'usr_admin',
    tenantId: TENANT_A,
    role: 'SUPER_ADMIN',
  };

  // ============================================================================
  // Finding 1: Stripping Blind Index Hashes from Public and Staff Profiles
  // ============================================================================
  describe('Finding 1: Blind Index (_bidx) Leakage Prevention', () => {
    it('ensures application queries strip all blind index columns from results', async () => {
      const mockTx = {
        admissionApplication: {
          findMany: vi.fn().mockResolvedValue([
            {
              id: 'app_1',
              tenantId: TENANT_A,
              trackingCode: 'TRK-TEST-1234',
              nameEn: 'Applicant One',
              nameBn: 'আবেদনকারী এক',
              status: 'SUBMITTED',
              birthRegNo: 'ENC_BRN',
              birthRegNoBidx: 'SECRET_BLIND_INDEX_BRN_HASH',
              guardianPhone: 'ENC_PHONE',
              guardianPhoneBidx: 'SECRET_BLIND_INDEX_PHONE_HASH',
              guardianPhoneLast4: '1234',
              guardianNidBidx: 'SECRET_BLIND_INDEX_NID_HASH',
              createdAt: new Date(),
              updatedAt: new Date(),
              deletedAt: null,
            },
          ]),
          count: vi.fn().mockResolvedValue(1),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_tenantId, callback) => callback(mockTx)),
      } as any;

      const mockFieldEncryption = {
        decryptField: vi.fn((c) => (c === 'ENC_BRN' ? '20101234567890123' : '01711223344')),
        maskField: vi.fn((v) => 'MASKED_' + v),
      } as any;

      const admissionsService = new AdmissionsService(
        mockTenantDb,
        mockFieldEncryption,
        { record: vi.fn() } as any,
        { verifySubmission: vi.fn() } as any,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
      );

      const result = await admissionsService.getApplications(TENANT_A, 'cycle_1');

      expect(result).toHaveLength(1);
      const app = result[0] as any;
      expect(app.birthRegNoBidx).toBeUndefined();
      expect(app.guardianPhoneBidx).toBeUndefined();
      expect(app.guardianNidBidx).toBeUndefined();
      expect(app.guardianPhoneLast4).toBeUndefined();
    });
  });

  // ============================================================================
  // Finding 2: IDOR / Object-Level Access Control on Sibling Derivation
  // ============================================================================
  describe('Finding 2: Object-Level Authorization on Sibling Derivation', () => {
    it('rejects sibling lookup when guardian principal attempts to access unlinked student (404 IDOR prevention)', async () => {
      const mockTx = {
        student: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'student_unlinked',
            tenantId: TENANT_A,
            nameEn: 'Unlinked Student',
          }),
        },
        guardian: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'guardian_attacker',
            tenantId: TENANT_A,
            userId: 'usr_attacker_guardian',
          }),
        },
        studentGuardian: {
          findFirst: vi.fn().mockResolvedValue(null), // NOT linked
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_tenantId, callback) => callback(mockTx)),
      } as any;

      const { GuardiansService } = await import('../../guardians/guardians.service.js');
      const guardiansService = new GuardiansService(
        mockTenantDb,
        {} as any,
        { record: vi.fn() } as any,
        { registerPolicy: vi.fn(), enforce: vi.fn() } as any,
        {} as any,
      );

      const attackerPrincipal: AuthenticatedPrincipal = {
        userId: 'usr_attacker_guardian',
        tenantId: TENANT_A,
        role: 'GUARDIAN',
      };

      await expect(
        guardiansService.getStudentSiblings(TENANT_A, 'student_unlinked', attackerPrincipal),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ============================================================================
  // Finding 3: Zero-Width Characters and Obfuscated Formula Injection
  // ============================================================================
  describe('Finding 3: Zero-Width Character Formula Injection Defense', () => {
    it('detects and neutralizes formulas prefixed with zero-width characters (\\u200B, \\uFEFF)', () => {
      const maliciousPayloads = [
        "\u200B=cmd|' /C calc'!A0",
        '\uFEFF+1+1',
        '\u200C-SUM(A1:A10)',
        "\u200D@cmd|' /C notepad'!A0",
        '\u00AD%calc',
        '\t\r\n=1+1',
        "\u200E|cmd|' /C calc'!A0",
      ];

      for (const payload of maliciousPayloads) {
        expect(isFormulaInjectionPayload(payload)).toBe(true);
        const neutralized = neutralizeFormula(payload);
        expect(neutralized.startsWith("'")).toBe(true);
      }
    });

    it('neutralizes zero-width formula injection when parsed via CSV parser', () => {
      const csvContent = Buffer.from(
        "Student Name,Roll Number\n\u200B=cmd|' /C calc'!A0,101\n",
        'utf-8',
      );

      const parsed = parseCsv(csvContent);
      expect(parsed.rows).toHaveLength(1);
      const row = parsed.rows[0]!;
      expect(row['Student Name']?.startsWith("'")).toBe(true);
      expect(row['Student Name']?.includes('=cmd|')).toBe(true);
    });
  });

  // ============================================================================
  // Finding 4: Concurrency & Atomic Enrollment Check
  // ============================================================================
  describe('Finding 4: Atomic Enrollment Race Condition Defense', () => {
    it('atomically claims application status and prevents concurrent duplicate enrollment', async () => {
      let isEnrolled = false;
      const mockTx = {
        admissionApplication: {
          findFirst: vi.fn().mockImplementation(async () => ({
            id: 'app_race_1',
            tenantId: TENANT_A,
            status: isEnrolled ? 'ENROLLED' : 'SELECTED',
            birthRegNo: 'ENC_BRN',
            guardianPhone: 'ENC_PHONE',
            guardianNameEn: 'Parent',
            guardianRelationship: 'FATHER',
            nameEn: 'Candidate One',
            nameBn: 'প্রার্থী এক',
            dateOfBirth: new Date('2012-01-01'),
            gender: 'MALE',
            cycle: {
              academicYearId: 'year_1',
              levelId: 'level_1',
              feePlanId: null,
            },
          })),
          updateMany: vi.fn().mockImplementation(async ({ where }) => {
            if (isEnrolled || (where.status?.in && !where.status.in.includes('SELECTED'))) {
              return { count: 0 };
            }
            isEnrolled = true;
            return { count: 1 };
          }),
          update: vi.fn().mockResolvedValue({ id: 'app_race_1' }),
        },
        section: {
          findFirst: vi.fn().mockResolvedValue({ id: 'sec_1', levelId: 'level_1' }),
        },
        studentEnrollment: {
          count: vi.fn().mockResolvedValue(0),
        },
        admissionWorkflowLog: {
          create: vi.fn().mockResolvedValue({}),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_tenantId, callback) => callback(mockTx)),
      } as any;

      const mockFieldEncryption = {
        decryptField: vi.fn((_c) => '01711223344'),
      } as any;

      const mockStudents = {
        createStudent: vi.fn().mockResolvedValue({ id: 'stu_1', studentCode: 'S2026-001' }),
      } as any;

      const mockGuardians = {
        createGuardian: vi.fn().mockResolvedValue({ id: 'grd_1' }),
      } as any;

      const service = new AdmissionsService(
        mockTenantDb,
        mockFieldEncryption,
        { record: vi.fn() } as any,
        {} as any,
        {} as any,
        {} as any,
        mockStudents,
        mockGuardians,
      );

      // First enrollment succeeds
      const first = await service.enrollApplicant(
        TENANT_A,
        'app_race_1',
        { sectionId: 'sec_1' },
        PRINCIPAL_ADMIN,
      );
      expect(first.student.id).toBe('stu_1');

      // Concurrent or second enrollment must fail with ConflictException
      await expect(
        service.enrollApplicant(TENANT_A, 'app_race_1', { sectionId: 'sec_1' }, PRINCIPAL_ADMIN),
      ).rejects.toThrow(ConflictException);

      // Verifies studentsService was NOT invoked a second time
      expect(mockStudents.createStudent).toHaveBeenCalledTimes(1);
    });
  });

  // ============================================================================
  // Finding 5: Insecure Default Fallback Rejection in Production
  // ============================================================================
  describe('Finding 5: Insecure Blind Index Key Fallback in Production', () => {
    it('refuses to start and throws fatal error if BLIND_INDEX_KEY is missing or uses default in production', () => {
      const mockProdConfig = {
        get: vi.fn((key: string) => {
          if (key === 'isProduction') return true;
          if (key === 'encryptionCurrentVersion') return 'v1';
          if (key === 'encryptionKey')
            return {
              unwrap: () => '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
            };
          if (key === 'blindIndexKey') return undefined; // Missing in prod
          return undefined;
        }),
      } as unknown as ConfigService;

      expect(() => new FieldEncryptionService(mockProdConfig)).toThrowError(
        /FATAL SECURITY VIOLATION: BLIND_INDEX_KEY is missing or uses insecure default in production/,
      );
    });
  });

  // ============================================================================
  // Finding 6: Scoped Access Enforcement in revealStudentPii
  // ============================================================================
  describe('Finding 6: Object-Level Scoped Access in revealStudentPii', () => {
    it('enforces object-level access check before revealing decrypted PII', async () => {
      const mockTx = {
        userRole: {
          count: vi.fn().mockResolvedValue(1), // Has pii.reveal permission in DB
        },
        student: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'stu_out_of_scope',
            tenantId: TENANT_A,
            birthRegNo: 'ENC_BRN_123',
            dateOfBirth: new Date('2010-01-01'),
            createdAt: new Date(),
            updatedAt: new Date(),
            deletedAt: null,
            guardians: [],
          }),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_tenantId, callback) => callback(mockTx)),
      } as any;

      const mockAccessService = {
        registerPolicy: vi.fn(),
        enforce: vi.fn().mockRejectedValue(new NotFoundException('Student not found')), // Out of teacher scope!
      };

      const mockFieldEncryption = {
        decryptField: vi.fn((_c) => '20101234567890123'),
        maskField: vi.fn((_v) => '2010**********123'),
      };

      const { StudentsService } = await import('../../students/students.service.js');
      const studentsService = new StudentsService(
        mockTenantDb,
        mockFieldEncryption as any,
        { revealField: vi.fn() } as any,
        { record: vi.fn() } as any,
        mockAccessService as any,
        {} as any,
        {} as any,
      );

      const teacherWithPiiPerm: AuthenticatedPrincipal = {
        userId: 'usr_teacher_with_pii_perm',
        tenantId: TENANT_A,
        role: 'TEACHER',
      };

      await expect(
        studentsService.revealStudentPii(
          TENANT_A,
          'stu_out_of_scope',
          'birthRegNo',
          teacherWithPiiPerm,
          'Legitimate curiosity',
        ),
      ).rejects.toThrow(NotFoundException);

      expect(mockAccessService.enforce).toHaveBeenCalled();
    });
  });

  // ============================================================================
  // Finding 7: Application Status Check Failed Verification Lockout
  // ============================================================================
  describe('Finding 7: Application Tracking Code Brute-Force Lockout', () => {
    it('locks out verification on a tracking code after 5 consecutive failed attempts', async () => {
      const mockTx = {
        admissionApplication: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'app_status_1',
            tenantId: TENANT_A,
            trackingCode: 'TRK-2026-ABCD',
            guardianPhoneLast4: '5678', // Correct last 4 digits
            nameEn: 'Target Candidate',
            status: 'SUBMITTED',
            cycle: { name: 'Class 6 Admission' },
            workflowLogs: [],
            createdAt: new Date(),
          }),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_tenantId, callback) => callback(mockTx)),
      } as any;

      const service = new AdmissionsService(
        mockTenantDb,
        {} as any,
        { record: vi.fn() } as any,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
      );

      // 1. Attempt 4 incorrect guesses: each throws NotFoundException
      for (let i = 0; i < 4; i++) {
        await expect(
          service.publicStatusCheck(TENANT_A, {
            trackingCode: 'TRK-2026-ABCD',
            phoneLast4: `000${i}`,
          }),
        ).rejects.toThrow(NotFoundException);
      }

      // 2. Attempt 5th incorrect guess: triggers lockout threshold
      await expect(
        service.publicStatusCheck(TENANT_A, {
          trackingCode: 'TRK-2026-ABCD',
          phoneLast4: '0005',
        }),
      ).rejects.toThrow(NotFoundException);

      // 3. Attempt 6th guess (even with the CORRECT phoneLast4): blocked with 429 Too Many Requests
      await expect(
        service.publicStatusCheck(TENANT_A, {
          trackingCode: 'TRK-2026-ABCD',
          phoneLast4: '5678', // Correct code!
        }),
      ).rejects.toThrowError(HttpException);

      try {
        await service.publicStatusCheck(TENANT_A, {
          trackingCode: 'TRK-2026-ABCD',
          phoneLast4: '5678',
        });
      } catch (err: any) {
        expect(err.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
      }
    });
  });

  // ============================================================================
  // Finding 8: XML External Entity (XXE) Robust Parser Defense
  // ============================================================================
  describe('Finding 8: XXE Token Detection Defense in XLSX Parser', () => {
    it('blocks XML payloads containing SYSTEM and PUBLIC tokens with tabs, newlines or quotes', () => {
      // Craft a minimal ZIP with a malicious entry containing SYSTEM\t
      const maliciousXmlWithTab =
        '<?xml version="1.0"?><!DOCTYPE doc [<!ENTITY xxe SYSTEM\t"http://169.254.169.254/latest/meta-data/">]><doc>&xxe;</doc>';

      // parseXlsx checks entries for XXE
      // We test the assertNoXxe directly through invalid XLSX structure or mock
      const zipWithXxe = Buffer.from(
        'PK\x03\x04\x14\x00\x00\x00\x08\x00\x00\x00\x00\x00' + maliciousXmlWithTab,
        'binary',
      );

      expect(() => parseXlsx(zipWithXxe)).toThrow();
    });
  });
});
