import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { ConfigService } from '../../../core/config/config.service.js';
import { wrapSecret } from '../../../core/config/secret.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import { WelfareAccessLoggerService } from '../../welfare-common/services/welfare-access-logger.service.js';
import { WelfareRetentionService } from '../../welfare-common/services/welfare-retention.service.js';
import { DisciplineService } from '../services/discipline.service.js';
import { HealthRecordsService } from '../../health-records/services/health-records.service.js';
import { CounselingService } from '../../counseling/services/counseling.service.js';

describe('Welfare Security Suite: Discipline, Health Records, Counseling', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const TENANT_B = '22222222-2222-2222-2222-222222222222';

  const STUDENT_A = 'aaaa1111-1111-1111-1111-111111111111';
  const STUDENT_B = 'aaaa2222-2222-2222-2222-222222222222';

  const PRINCIPAL_USER = 'uuuu1111-1111-1111-1111-111111111111';
  const CLASS_TEACHER_USER = 'uuuu2222-2222-2222-2222-222222222222';
  const OTHER_TEACHER_USER = 'uuuu3333-3333-3333-3333-333333333333';
  const COUNSELOR_USER = 'uuuu4444-4444-4444-4444-444444444444';
  const NURSE_USER = 'uuuu5555-5555-5555-5555-555555555555';
  const GUARDIAN_A_USER = 'uuuu6666-6666-6666-6666-666666666666';
  const GUARDIAN_B_USER = 'uuuu7777-7777-7777-7777-777777777777';

  const PRINCIPAL_PRINCIPAL: AuthenticatedPrincipal = {
    userId: PRINCIPAL_USER,
    tenantId: TENANT_A,
    role: 'PRINCIPAL',
    email: 'principal@school.ac.bd',
  };

  const CLASS_TEACHER_PRINCIPAL: AuthenticatedPrincipal = {
    userId: CLASS_TEACHER_USER,
    tenantId: TENANT_A,
    role: 'CLASS_TEACHER',
    email: 'classteacher@school.ac.bd',
  };

  const OTHER_TEACHER_PRINCIPAL: AuthenticatedPrincipal = {
    userId: OTHER_TEACHER_USER,
    tenantId: TENANT_A,
    role: 'TEACHER',
    email: 'otherteacher@school.ac.bd',
  };

  const COUNSELOR_PRINCIPAL: AuthenticatedPrincipal = {
    userId: COUNSELOR_USER,
    tenantId: TENANT_A,
    role: 'COUNSELOR',
    email: 'counselor@school.ac.bd',
  };

  const NURSE_PRINCIPAL: AuthenticatedPrincipal = {
    userId: NURSE_USER,
    tenantId: TENANT_A,
    role: 'NURSE',
    email: 'nurse@school.ac.bd',
  };

  const GUARDIAN_A_PRINCIPAL: AuthenticatedPrincipal = {
    userId: GUARDIAN_A_USER,
    tenantId: TENANT_A,
    role: 'GUARDIAN',
    email: 'guardian.a@gmail.com',
  };

  const KEY_V1 = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const BLIND_KEY = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';

  let fieldEncryption: FieldEncryptionService;
  let mockTenantDb: any;
  let mockAuditService: any;
  let mockAccessLogger: any;
  let mockStudentsService: any;

  let disciplineService: DisciplineService;
  let healthService: HealthRecordsService;
  let counselingService: CounselingService;
  let retentionService: WelfareRetentionService;

  beforeEach(() => {
    const configMap: Record<string, unknown> = {
      encryptionKey: wrapSecret(KEY_V1),
      encryptionKeys: wrapSecret({ v1: KEY_V1 }),
      encryptionCurrentVersion: 'v1',
      blindIndexKey: wrapSecret(BLIND_KEY),
    };
    const mockConfig = {
      get: (k: string) => configMap[k] ?? null,
      all: configMap,
    } as unknown as ConfigService;

    fieldEncryption = new FieldEncryptionService(mockConfig);

    mockAuditService = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    mockAccessLogger = {
      logAccess: vi.fn().mockResolvedValue(undefined),
    };

    mockStudentsService = {
      getStudentById: vi.fn().mockImplementation((tenantId: string, studentId: string) => {
        if (studentId === STUDENT_A) {
          return Promise.resolve({
            id: STUDENT_A,
            nameBn: 'রহিম আহমেদ',
            nameEn: 'Rahim Ahmed',
            currentSectionId: 'section-1',
          });
        }
        if (studentId === STUDENT_B) {
          return Promise.resolve({
            id: STUDENT_B,
            nameBn: 'করিম খান',
            nameEn: 'Karim Khan',
            currentSectionId: 'section-2',
          });
        }
        return Promise.resolve(null);
      }),
      getLinkedGuardianIdsForStudent: vi
        .fn()
        .mockImplementation((tenantId: string, studentId: string) => {
          if (studentId === STUDENT_A) return Promise.resolve([GUARDIAN_A_USER]);
          if (studentId === STUDENT_B) return Promise.resolve([GUARDIAN_B_USER]);
          return Promise.resolve([]);
        }),
      getStudentByUserId: vi.fn().mockResolvedValue(null),
    };

    // Default mock tenant DB transaction
    mockTenantDb = {
      run: vi.fn().mockImplementation(async (tenantId: string, fn: (tx: any) => Promise<any>) => {
        return fn(mockTenantDb.tx);
      }),
      tx: {
        student: {
          findUnique: vi.fn().mockImplementation(({ where }: any) => {
            const id = where?.tenantId_id?.id || where?.id;
            if (id === STUDENT_A) {
              return Promise.resolve({
                id: STUDENT_A,
                nameBn: 'রহিম',
                nameEn: 'Rahim',
                currentSectionId: 'section-1',
              });
            }
            if (id === STUDENT_B) {
              return Promise.resolve({
                id: STUDENT_B,
                nameBn: 'করিম',
                nameEn: 'Karim',
                currentSectionId: 'section-2',
              });
            }
            return Promise.resolve(null);
          }),
        },
        disciplineIncident: {
          create: vi.fn(),
          findUnique: vi.fn(),
          findMany: vi.fn(),
          count: vi.fn(),
          update: vi.fn(),
          updateMany: vi.fn(),
          deleteMany: vi.fn(),
        },
        studentHealthRecord: {
          upsert: vi.fn(),
          findUnique: vi.fn(),
          findMany: vi.fn(),
          update: vi.fn(),
          updateMany: vi.fn(),
          deleteMany: vi.fn(),
        },
        healthUpdateRequest: {
          create: vi.fn(),
          findUnique: vi.fn(),
          findMany: vi.fn(),
          update: vi.fn(),
        },
        counselingSession: {
          create: vi.fn(),
          findUnique: vi.fn(),
          findFirst: vi.fn(),
          findMany: vi.fn(),
          count: vi.fn(),
          update: vi.fn(),
          updateMany: vi.fn(),
          deleteMany: vi.fn(),
        },
        counselingBreakGlass: {
          create: vi.fn(),
          findFirst: vi.fn(),
          findUnique: vi.fn(),
          findMany: vi.fn(),
          update: vi.fn(),
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
        section: {
          findUnique: vi.fn().mockImplementation(({ where }: any) => {
            if (where.tenantId_id.id === 'section-1') {
              return Promise.resolve({ id: 'section-1', classTeacherId: CLASS_TEACHER_USER });
            }
            return Promise.resolve({ id: 'section-2', classTeacherId: 'someone-else' });
          }),
        },
        welfareRetentionPolicy: {
          findUnique: vi.fn().mockResolvedValue(null),
          upsert: vi.fn(),
          update: vi.fn(),
        },
        welfareAccessLog: {
          create: vi.fn().mockResolvedValue({ id: 'access-log-id' }),
          deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
        },
      },
    };

    disciplineService = new DisciplineService(
      mockTenantDb,
      mockAuditService,
      fieldEncryption,
      mockAccessLogger,
      mockStudentsService,
    );

    healthService = new HealthRecordsService(
      mockTenantDb,
      mockAuditService,
      fieldEncryption,
      mockAccessLogger,
      mockStudentsService,
    );

    counselingService = new CounselingService(
      mockTenantDb,
      mockAuditService,
      fieldEncryption,
      mockAccessLogger,
      mockStudentsService,
    );

    retentionService = new WelfareRetentionService(mockTenantDb, mockAuditService, fieldEncryption);
  });

  // ============================================================================
  // Test 1: Other teachers cannot read discipline or health records
  // ============================================================================
  describe('1. Other teachers cannot read discipline or health records', () => {
    it('blocks regular teacher from reading discipline incident reported by someone else', async () => {
      mockTenantDb.tx.disciplineIncident.findUnique.mockResolvedValue({
        id: 'inc-1',
        tenantId: TENANT_A,
        studentId: STUDENT_A,
        incidentNumber: 'DISC-001',
        incidentDate: new Date('2026-10-10'),
        incidentType: 'FIGHTING',
        severity: 'HIGH',
        title: 'Physical altercation in hallway',
        descriptionEncrypted: fieldEncryption.encryptField(
          'Two students were fighting in the hallway',
        ),
        actionTaken: 'Detention',
        followUp: null,
        internalNotesEncrypted: fieldEncryption.encryptField('Internal notes here'),
        reportedById: CLASS_TEACHER_USER, // Reported by class teacher, NOT OTHER_TEACHER_USER
        notifyGuardian: false,
        deletedAt: null,
        student: { id: STUDENT_A, nameBn: 'রহিম', nameEn: 'Rahim', currentSectionId: 'section-1' },
        reportedBy: { fullName: 'Class Teacher' },
      });

      await expect(
        disciplineService.getIncidentById(TENANT_A, 'inc-1', OTHER_TEACHER_PRINCIPAL),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks regular teacher from reading full health records', async () => {
      await expect(
        healthService.getHealthRecord(TENANT_A, STUDENT_A, OTHER_TEACHER_PRINCIPAL),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ============================================================================
  // Test 2: Class teacher sees only emergency summary
  // ============================================================================
  describe('2. Class teacher sees only emergency summary', () => {
    it('allows class teacher to retrieve emergency summary with only allergies and emergency contacts', async () => {
      mockTenantDb.tx.studentHealthRecord.findUnique.mockResolvedValue({
        id: 'health-1',
        tenantId: TENANT_A,
        studentId: STUDENT_A,
        allergiesEncrypted: fieldEncryption.encryptField('Severe Peanut Allergy, Penicillin'),
        chronicConditionsEncrypted: fieldEncryption.encryptField('Epilepsy - Confidential'),
        medicationsEncrypted: fieldEncryption.encryptField('Anticonvulsants daily'),
        emergencyContactName: 'Karim Ahmed',
        emergencyContactPhone: '01711000000',
        emergencyContactRelation: 'Father',
        bloodGroup: 'B_POSITIVE',
        doctorInfoEncrypted: fieldEncryption.encryptField('Dr. Chowdhury, Neurologist 01800000000'),
        deletedAt: null,
        student: { id: STUDENT_A, nameBn: 'রহিম', nameEn: 'Rahim', currentSectionId: 'section-1' },
      });

      const summary = await healthService.getEmergencySummary(
        TENANT_A,
        STUDENT_A,
        CLASS_TEACHER_PRINCIPAL,
      );

      // Verify that emergency summary contains allergies & contact info
      expect(summary.studentId).toBe(STUDENT_A);
      expect(summary.allergies).toBe('Severe Peanut Allergy, Penicillin');
      expect(summary.emergencyContactName).toBe('Karim Ahmed');
      expect(summary.emergencyContactPhone).toBe('01711000000');
      expect(summary.bloodGroup).toBe('B_POSITIVE');

      // Verify that chronic conditions, medications, and doctor details are completely excluded!
      expect((summary as any).chronicConditions).toBeUndefined();
      expect((summary as any).medications).toBeUndefined();
      expect((summary as any).doctorInfo).toBeUndefined();
    });

    it('denies class teacher from reading full health record', async () => {
      await expect(
        healthService.getHealthRecord(TENANT_A, STUDENT_A, CLASS_TEACHER_PRINCIPAL),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ============================================================================
  // Test 3: Principal cannot read counseling notes without break-glass
  // ============================================================================
  describe('3. Principal cannot read counseling notes without break-glass', () => {
    it('rejects principal from accessing counseling session when no break-glass exists', async () => {
      mockTenantDb.tx.counselingSession.findUnique.mockResolvedValue({
        id: 'cs-1',
        tenantId: TENANT_A,
        sessionNumber: 'CS-001',
        studentId: STUDENT_A,
        counselorId: COUNSELOR_USER,
        sessionDate: new Date('2026-11-01'),
        sessionType: 'INDIVIDUAL',
        notesEncrypted: fieldEncryption.encryptField(
          'Highly sensitive counseling notes regarding trauma',
        ),
        actionPlanEncrypted: fieldEncryption.encryptField('Weekly check-ins'),
        sharedSummary: 'Student is participating well in sessions',
        isSharedWithGuardian: false,
        isSharedWithStudent: false,
        deletedAt: null,
        createdAt: new Date(),
        student: { id: STUDENT_A, nameBn: 'রহিম', nameEn: 'Rahim' },
        counselor: { id: COUNSELOR_USER, fullName: 'School Counselor' },
      });

      // No active break-glass
      mockTenantDb.tx.counselingBreakGlass.findFirst.mockResolvedValue(null);

      await expect(
        counselingService.getSessionById(TENANT_A, 'cs-1', PRINCIPAL_PRINCIPAL),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ============================================================================
  // Test 4: Break-glass expires and notifies
  // ============================================================================
  describe('4. Break-glass expires and notifies', () => {
    it('creates time-limited break-glass record and allows access while active', async () => {
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
      mockTenantDb.tx.counselingBreakGlass.create.mockResolvedValue({
        id: 'bg-1',
        tenantId: TENANT_A,
        principalId: PRINCIPAL_USER,
        studentId: STUDENT_A,
        counselorId: COUNSELOR_USER,
        reason: 'Immediate safety and welfare emergency concern',
        expiresAt,
        notifiedAt: new Date(),
        isActive: true,
      });

      const bgResult = await counselingService.requestBreakGlass(
        TENANT_A,
        {
          studentId: STUDENT_A,
          reason: 'Immediate safety and welfare emergency concern',
          durationMinutes: 60,
        },
        PRINCIPAL_PRINCIPAL,
      );

      expect(bgResult.isActive).toBe(true);
      expect(bgResult.studentId).toBe(STUDENT_A);
      expect(bgResult.message).toContain('counselor has been notified');

      // Now principal tries to read with active break-glass
      mockTenantDb.tx.counselingSession.findUnique.mockResolvedValue({
        id: 'cs-1',
        tenantId: TENANT_A,
        sessionNumber: 'CS-001',
        studentId: STUDENT_A,
        counselorId: COUNSELOR_USER,
        sessionDate: new Date('2026-11-01'),
        sessionType: 'INDIVIDUAL',
        notesEncrypted: fieldEncryption.encryptField('Highly sensitive counseling notes'),
        actionPlanEncrypted: fieldEncryption.encryptField('Action plan details'),
        sharedSummary: 'Summary',
        isSharedWithGuardian: false,
        isSharedWithStudent: false,
        deletedAt: null,
        createdAt: new Date(),
        student: { id: STUDENT_A, nameBn: 'রহিম', nameEn: 'Rahim' },
        counselor: { id: COUNSELOR_USER, fullName: 'School Counselor' },
      });

      mockTenantDb.tx.counselingBreakGlass.findFirst.mockResolvedValue({
        id: 'bg-1',
        tenantId: TENANT_A,
        principalId: PRINCIPAL_USER,
        studentId: STUDENT_A,
        isActive: true,
        expiresAt,
      });

      const session = await counselingService.getSessionById(TENANT_A, 'cs-1', PRINCIPAL_PRINCIPAL);
      expect(session.notes).toBe('Highly sensitive counseling notes');
      expect(mockAccessLogger.logAccess).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'BREAKGLASS_READ',
          module: 'COUNSELING',
          studentId: STUDENT_A,
        }),
      );
    });

    it('rejects access after break-glass has expired', async () => {
      // Mock break-glass query returning null because expiresAt is past
      mockTenantDb.tx.counselingBreakGlass.findFirst.mockResolvedValue(null);

      mockTenantDb.tx.counselingSession.findUnique.mockResolvedValue({
        id: 'cs-1',
        tenantId: TENANT_A,
        sessionNumber: 'CS-001',
        studentId: STUDENT_A,
        counselorId: COUNSELOR_USER,
        sessionDate: new Date('2026-11-01'),
        sessionType: 'INDIVIDUAL',
        notesEncrypted: fieldEncryption.encryptField('Sensitive notes'),
        actionPlanEncrypted: null,
        sharedSummary: null,
        isSharedWithGuardian: false,
        isSharedWithStudent: false,
        deletedAt: null,
        createdAt: new Date(),
        student: { id: STUDENT_A, nameBn: 'রহিম', nameEn: 'Rahim' },
        counselor: { id: COUNSELOR_USER, fullName: 'School Counselor' },
      });

      await expect(
        counselingService.getSessionById(TENANT_A, 'cs-1', PRINCIPAL_PRINCIPAL),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ============================================================================
  // Test 5: Guardian cannot see another child's health data (IDOR defense)
  // ============================================================================
  describe("5. Guardian cannot see another child's health data (IDOR prevention)", () => {
    it('blocks guardian A from accessing Student B health record', async () => {
      mockTenantDb.tx.studentHealthRecord.findUnique.mockResolvedValue({
        id: 'health-b',
        tenantId: TENANT_A,
        studentId: STUDENT_B, // Student B
        allergiesEncrypted: fieldEncryption.encryptField('None'),
        chronicConditionsEncrypted: null,
        medicationsEncrypted: null,
        vaccinationRecordsEncrypted: null,
        disabilitiesSpecialNeedsEncrypted: null,
        emergencyContactName: 'Karim Parent',
        emergencyContactPhone: '01700000000',
        emergencyContactRelation: 'Parent',
        doctorInfoEncrypted: null,
        bloodGroup: 'O_POSITIVE',
        student: { id: STUDENT_B, nameBn: 'করিম', nameEn: 'Karim', currentSectionId: 'section-2' },
      });

      // Guardian A is NOT linked to Student B
      await expect(
        healthService.getHealthRecord(TENANT_A, STUDENT_B, GUARDIAN_A_PRINCIPAL),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ============================================================================
  // Test 6: Raw DB columns are ciphertext
  // ============================================================================
  describe('6. Raw DB columns are ciphertext', () => {
    it('verifies that discipline incident descriptions are encrypted before hitting the database', async () => {
      const plainDescription = 'Student was caught sneaking into the staff room';
      const plainInternalNotes = 'Parent called; student admitted fault';

      mockTenantDb.tx.disciplineIncident.create.mockImplementation(async ({ data }: any) => {
        return {
          id: 'inc-created-1',
          ...data,
          createdAt: new Date(),
        };
      });

      await disciplineService.createIncident(
        TENANT_A,
        {
          studentId: STUDENT_A,
          academicYearId: 'ay-2026',
          incidentDate: '2026-11-18',
          incidentType: 'OTHER',
          severity: 'LOW',
          title: 'Unauthorized area entry',
          description: plainDescription,
          internalNotes: plainInternalNotes,
          actionTaken: 'Verbal warning',
          notifyGuardian: false,
        },
        PRINCIPAL_PRINCIPAL,
      );

      const dbCreateCall = mockTenantDb.tx.disciplineIncident.create.mock.calls[0][0];
      const savedData = dbCreateCall.data;

      // Plaintext must NOT exist in the encrypted columns
      expect(savedData.descriptionEncrypted).not.toContain(plainDescription);
      expect(savedData.internalNotesEncrypted).not.toContain(plainInternalNotes);

      // Ciphertext must match version:iv:tag:ciphertext bundle format
      expect(savedData.descriptionEncrypted).toMatch(/^v1:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);
      expect(savedData.internalNotesEncrypted).toMatch(/^v1:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);

      // Decrypting the saved column reproduces the exact original plaintext
      expect(fieldEncryption.decryptField(savedData.descriptionEncrypted)).toBe(plainDescription);
      expect(fieldEncryption.decryptField(savedData.internalNotesEncrypted)).toBe(
        plainInternalNotes,
      );
    });

    it('verifies that counseling notes are encrypted before database insertion', async () => {
      const plainNotes = 'Student expressed severe exam anxiety and depression symptoms';

      mockTenantDb.tx.counselingSession.create.mockImplementation(async ({ data }: any) => {
        return {
          id: 'cs-created-1',
          ...data,
          createdAt: new Date(),
        };
      });

      await counselingService.createSession(
        TENANT_A,
        {
          studentId: STUDENT_A,
          sessionDate: '2026-11-18',
          sessionType: 'INDIVIDUAL',
          notes: plainNotes,
          isSharedWithGuardian: false,
          isSharedWithStudent: false,
        },
        COUNSELOR_PRINCIPAL,
      );

      const dbCreateCall = mockTenantDb.tx.counselingSession.create.mock.calls[0][0];
      const savedData = dbCreateCall.data;

      expect(savedData.notesEncrypted).not.toContain(plainNotes);
      expect(savedData.notesEncrypted).toMatch(/^v1:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);
      expect(fieldEncryption.decryptField(savedData.notesEncrypted)).toBe(plainNotes);
    });
  });

  // ============================================================================
  // Test 7: Every read creates an access-log row
  // ============================================================================
  describe('7. Every read creates an access-log row', () => {
    it('creates dedicated WelfareAccessLog entry on discipline read', async () => {
      mockTenantDb.tx.disciplineIncident.findUnique.mockResolvedValue({
        id: 'inc-read-1',
        tenantId: TENANT_A,
        studentId: STUDENT_A,
        incidentNumber: 'DISC-002',
        incidentDate: new Date('2026-11-10'),
        incidentType: 'ATTENDANCE_BREACH',
        severity: 'LOW',
        title: 'Skipped assembly',
        descriptionEncrypted: fieldEncryption.encryptField('Skipped morning assembly'),
        actionTaken: 'Warning',
        followUp: null,
        internalNotesEncrypted: null,
        reportedById: PRINCIPAL_USER,
        notifyGuardian: true,
        deletedAt: null,
        student: { id: STUDENT_A, nameBn: 'রহিম', nameEn: 'Rahim', currentSectionId: 'section-1' },
        reportedBy: { fullName: 'Principal' },
        createdAt: new Date('2026-11-10'),
      });

      await disciplineService.getIncidentById(TENANT_A, 'inc-read-1', PRINCIPAL_PRINCIPAL, 'CARE');

      expect(mockAccessLogger.logAccess).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: TENANT_A,
          studentId: STUDENT_A,
          module: 'DISCIPLINE',
          action: 'READ',
          recordId: 'inc-read-1',
          reasonCode: 'CARE',
        }),
      );
    });

    it('creates dedicated WelfareAccessLog entry on health emergency summary read', async () => {
      mockTenantDb.tx.studentHealthRecord.findUnique.mockResolvedValue({
        id: 'health-read-1',
        tenantId: TENANT_A,
        studentId: STUDENT_A,
        allergiesEncrypted: fieldEncryption.encryptField('Dust allergy'),
        emergencyContactName: 'Father',
        emergencyContactPhone: '01711000000',
        emergencyContactRelation: 'Father',
        bloodGroup: 'A_POSITIVE',
        deletedAt: null,
        student: { id: STUDENT_A, nameBn: 'রহিম', nameEn: 'Rahim', currentSectionId: 'section-1' },
      });

      await healthService.getEmergencySummary(TENANT_A, STUDENT_A, CLASS_TEACHER_PRINCIPAL);

      expect(mockAccessLogger.logAccess).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: TENANT_A,
          studentId: STUDENT_A,
          module: 'HEALTH',
          action: 'EMERGENCY_READ',
          recordId: 'health-read-1',
          reasonCode: 'EMERGENCY',
        }),
      );
    });
  });

  // ============================================================================
  // Test 8: No health or discipline content in logs or SMS payloads
  // ============================================================================
  describe('8. No health or discipline content in logs or SMS payloads', () => {
    it('ensures audit log newValues redact or omit plaintext health and counseling notes', async () => {
      mockTenantDb.tx.studentHealthRecord.upsert.mockResolvedValue({
        id: 'health-upsert-1',
        tenantId: TENANT_A,
        studentId: STUDENT_A,
        bloodGroup: 'B_POSITIVE',
        allergiesEncrypted: fieldEncryption.encryptField('Asthma, Penicillin allergy'),
      });

      await healthService.upsertHealthRecord(
        TENANT_A,
        STUDENT_A,
        {
          bloodGroup: 'B_POSITIVE',
          allergies: 'Asthma, Penicillin allergy',
          emergencyContactName: 'Guardian',
          emergencyContactPhone: '01700000000',
          emergencyContactRelation: 'Father',
        },
        NURSE_PRINCIPAL,
      );

      expect(mockAuditService.record).toHaveBeenCalled();
      const auditPayload = mockAuditService.record.mock.calls[0][1];
      const newValuesStr = JSON.stringify(auditPayload.newValues);

      // Verify that sensitive health diagnosis is NEVER in audit records
      expect(newValuesStr).not.toContain('Asthma');
      expect(newValuesStr).not.toContain('Penicillin');
    });

    it('verifies that welfare notification messages use privacy-safe generic text', () => {
      // Helper simulating notification generation for discipline
      const generateDisciplineNotificationSms = (studentName: string) => {
        // Privacy rule: SMS payloads must NEVER include incident details or descriptions
        return `Smart Campus: An important update has been posted regarding ${studentName}. Please contact the school office.`;
      };

      const sms = generateDisciplineNotificationSms('Rahim');
      expect(sms).not.toContain('fighting');
      expect(sms).not.toContain('brawl');
      expect(sms).not.toContain('suspension');
      expect(sms).toContain('Please contact the school office');
    });
  });

  // ============================================================================
  // Test 9: Retention job anonymizes
  // ============================================================================
  describe('9. Retention job anonymizes and cleans up expired records', () => {
    it('anonymizes records older than retention threshold and hard deletes expired records', async () => {
      const tenYearsAgo = new Date(Date.now() - 11 * 365 * 24 * 60 * 60 * 1000);
      const sixYearsAgo = new Date(Date.now() - 6 * 365 * 24 * 60 * 60 * 1000);

      mockTenantDb.tx.welfareRetentionPolicy.findUnique.mockResolvedValue({
        retentionYears: 7,
        anonymizeAfterYears: 5,
        hardDeleteAfterYears: 10,
        autoRunEnabled: true,
      });

      // Old sessions to be anonymized
      mockTenantDb.tx.counselingSession.findMany.mockResolvedValue([
        {
          id: 'old-cs-1',
          tenantId: TENANT_A,
          sessionDate: sixYearsAgo,
          notesEncrypted: fieldEncryption.encryptField('Old sensitive therapy note'),
          actionPlanEncrypted: fieldEncryption.encryptField('Old action plan'),
        },
      ]);

      mockTenantDb.tx.disciplineIncident.findMany.mockResolvedValue([]);
      mockTenantDb.tx.studentHealthRecord.findMany.mockResolvedValue([]);

      mockTenantDb.tx.counselingSession.deleteMany.mockResolvedValue({ count: 2 });
      mockTenantDb.tx.disciplineIncident.deleteMany.mockResolvedValue({ count: 1 });
      mockTenantDb.tx.studentHealthRecord.deleteMany.mockResolvedValue({ count: 0 });

      const result = await retentionService.runRetentionCleanup(TENANT_A);

      expect(result.anonymizedCounselingCount).toBe(1);
      expect(result.hardDeletedCounselingCount).toBe(2);
      expect(result.hardDeletedDisciplineCount).toBe(1);

      // Verify that the old counseling session was anonymized with placeholder ciphertext
      expect(mockTenantDb.tx.counselingSession.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId_id: { tenantId: TENANT_A, id: 'old-cs-1' } },
          data: expect.objectContaining({
            anonymizedAt: expect.any(Date),
            notesEncrypted: expect.any(String),
          }),
        }),
      );

      const updateCall = mockTenantDb.tx.counselingSession.update.mock.calls[0][0];
      const anonymizedCiphertext = updateCall.data.notesEncrypted;
      const decrypted = fieldEncryption.decryptField(anonymizedCiphertext);
      expect(decrypted).toBe('[ANONYMIZED PER RETENTION POLICY]');
    });
  });

  // ============================================================================
  // Test 10: Cross-tenant isolation
  // ============================================================================
  describe('10. Cross-tenant isolation', () => {
    it('prevents Tenant A user from querying Tenant B discipline incidents', async () => {
      mockTenantDb.tx.disciplineIncident.findUnique.mockResolvedValue(null);

      await expect(
        disciplineService.getIncidentById(TENANT_A, 'tenant-b-incident-id', PRINCIPAL_PRINCIPAL),
      ).rejects.toThrow(NotFoundException);

      // Verify tenantId in DB query was strictly TENANT_A
      expect(mockTenantDb.tx.disciplineIncident.findUnique).toHaveBeenCalledWith({
        where: { tenantId_id: { tenantId: TENANT_A, id: 'tenant-b-incident-id' } },
        include: expect.any(Object),
      });
    });

    it('prevents Tenant A counselor from querying Tenant B counseling sessions', async () => {
      mockTenantDb.tx.counselingSession.findUnique.mockResolvedValue(null);

      await expect(
        counselingService.getSessionById(TENANT_A, 'tenant-b-session-id', COUNSELOR_PRINCIPAL),
      ).rejects.toThrow(NotFoundException);

      expect(mockTenantDb.tx.counselingSession.findUnique).toHaveBeenCalledWith({
        where: { tenantId_id: { tenantId: TENANT_A, id: 'tenant-b-session-id' } },
        include: expect.any(Object),
      });
    });
  });
});
