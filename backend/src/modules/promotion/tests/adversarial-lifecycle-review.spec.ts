import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { ConfigService } from '../../../core/config/config.service.js';
import { PromotionService } from '../services/promotion.service.js';
import { CertificatesService } from '../../certificates/services/certificates.service.js';
import { CertificateCounterService } from '../../certificates/services/certificate-counter.service.js';
import { CertificatePdfService } from '../../certificates/services/certificate-pdf.service.js';
import { IdCardsService } from '../../id-cards/services/id-cards.service.js';
import { IdCardTokenService } from '../../id-cards/services/id-card-token.service.js';
import { IdCardPdfService } from '../../id-cards/services/id-card-pdf.service.js';
import { CounselingService } from '../../counseling/services/counseling.service.js';
import { WelfareRetentionService } from '../../welfare-common/services/welfare-retention.service.js';
import { wrapSecret } from '../../../core/config/secret.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';

describe('Adversarial Review & Regression Suite: Phase 1A Lifecycle & Welfare Modules', () => {
  const KEY_V1 = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const BLIND_KEY = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';

  const TENANT_A = '11111111-1111-4111-a111-111111111111';
  const STUDENT_A = 'student-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const PRINCIPAL_USER = 'principal-user-1111-1111-1111-111111111111';
  const COUNSELOR_USER = 'counselor-user-2222-2222-2222-222222222222';

  const PRINCIPAL_ADMIN: AuthenticatedPrincipal = {
    userId: PRINCIPAL_USER,
    tenantId: TENANT_A,
    role: 'ADMIN',
  };

  const PRINCIPAL_COUNSELOR: AuthenticatedPrincipal = {
    userId: COUNSELOR_USER,
    tenantId: TENANT_A,
    role: 'COUNSELOR',
  };

  const PRINCIPAL_HEAD: AuthenticatedPrincipal = {
    userId: PRINCIPAL_USER,
    tenantId: TENANT_A,
    role: 'PRINCIPAL',
  };

  let mockTenantDb: any;
  let mockAuditService: any;
  let mockAccessLogger: any;
  let mockStudentsPublicService: any;
  let mockFinanceApi: any;
  let mockAttendanceApi: any;
  let mockExamsApi: any;
  let mockConfigService: any;

  let promotionService: PromotionService;
  let certificatesService: CertificatesService;
  let certificateCounterService: CertificateCounterService;
  let idCardsService: IdCardsService;
  let idCardTokenService: IdCardTokenService;
  let counselingService: CounselingService;
  let welfareRetentionService: WelfareRetentionService;
  let fieldEncryption: FieldEncryptionService;

  let dbPromotionBatches: any[];
  let dbCertificates: any[];
  let dbIdCards: any[];
  let dbBreakGlasses: any[];
  let rawQueriesExecuted: string[];

  beforeEach(() => {
    dbPromotionBatches = [];
    dbCertificates = [];
    dbIdCards = [];
    dbBreakGlasses = [];
    rawQueriesExecuted = [];

    mockAuditService = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    mockAccessLogger = {
      logAccess: vi.fn().mockResolvedValue(undefined),
    };

    mockStudentsPublicService = {
      getStudentById: vi.fn().mockResolvedValue({ id: STUDENT_A, nameBn: 'মুহাম্মদ আব্দুল্লাহ' }),
      createEnrollment: vi.fn().mockResolvedValue('new-enr-1'),
      deleteEnrollment: vi.fn().mockResolvedValue(undefined),
      updateStudentPlacement: vi.fn().mockResolvedValue(undefined),
      hasDependentDataInYear: vi.fn().mockResolvedValue(false),
      getEnrolledStudentsForPromotion: vi.fn().mockResolvedValue([]),
    };

    mockFinanceApi = {
      getStudentDueSummary: vi.fn().mockResolvedValue({ totalDueMinor: 0 }),
    };

    mockAttendanceApi = {
      getStudentAttendancePercentage: vi.fn().mockResolvedValue(95),
    };

    mockExamsApi = {
      getStudentPassStatus: vi.fn().mockResolvedValue(true),
    };

    mockConfigService = {
      get: vi.fn().mockImplementation((key: string) => {
        if (key === 'ID_CARD_TOKEN_SECRET') return 'super-secret-token-key-32-chars-long!!';
        if (key === 'jwtAccessSecret') return wrapSecret('super-secret-token-key-32-chars-long!!');
        return null;
      }),
    };

    const configMap: Record<string, unknown> = {
      encryptionKey: wrapSecret(KEY_V1),
      encryptionKeys: wrapSecret({ v1: KEY_V1 }),
      encryptionCurrentVersion: 'v1',
      blindIndexKey: wrapSecret(BLIND_KEY),
    };
    const mockEncryptionConfig = {
      get: (k: string) => configMap[k] ?? null,
      all: configMap,
    } as unknown as ConfigService;

    fieldEncryption = new FieldEncryptionService(mockEncryptionConfig);

    mockTenantDb = {
      run: vi.fn().mockImplementation(async (tenantId: string, op: any) => {
        const tx: any = {
          $executeRaw: vi
            .fn()
            .mockImplementation(async (strings: TemplateStringsArray, ..._values: any[]) => {
              const raw = strings.join('?');
              rawQueriesExecuted.push(raw);
              return 1;
            }),
          promotionRule: {
            findUnique: vi.fn().mockResolvedValue({ rollbackWindowDays: 7 }),
          },
          promotionBatch: {
            findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
              const id = where.tenantId_id?.id || where.id;
              const batch = dbPromotionBatches.find((b) => b.tenantId === tenantId && b.id === id);
              if (!batch) return null;
              return { ...batch, studentActions: batch.studentActions || [] };
            }),
            update: vi.fn().mockImplementation(async ({ where, data }: any) => {
              const id = where.tenantId_id?.id || where.id;
              const batch = dbPromotionBatches.find((b) => b.tenantId === tenantId && b.id === id);
              if (batch) Object.assign(batch, data);
              return batch;
            }),
          },
          certificateRecord: {
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              const cert = dbCertificates.find(
                (c) =>
                  c.tenantId === tenantId &&
                  (!where.verificationCode || c.verificationCode === where.verificationCode),
              );
              if (!cert) return null;
              return {
                ...cert,
                student: {
                  id: cert.studentId,
                  nameBn: 'মুহাম্মদ আব্দুল্লাহ',
                  nameEn: 'Muhammad Abdullah',
                },
                tenant: { id: tenantId, name: 'Model School', nameBn: 'মডেল স্কুল' },
              };
            }),
          },
          idCardRecord: {
            findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
              const id = where.tenantId_id?.id || where.id;
              const card = dbIdCards.find((c) => c.tenantId === tenantId && c.id === id);
              if (!card) return null;
              return {
                ...card,
                student: { id: card.studentId, nameBn: 'সাদিয়া ইসলাম', nameEn: 'Sadia Islam' },
                tenant: { id: tenantId, name: 'Model School', nameBn: 'মডেল স্কুল' },
              };
            }),
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              const card = dbIdCards.find(
                (c) =>
                  c.tenantId === tenantId &&
                  (!where.opaqueSignedToken || c.opaqueSignedToken === where.opaqueSignedToken),
              );
              if (!card) return null;
              return {
                ...card,
                student: { id: card.studentId, nameBn: 'সাদিয়া ইসলাম', nameEn: 'Sadia Islam' },
                tenant: { id: tenantId, name: 'Model School', nameBn: 'মডেল স্কুল' },
              };
            }),
          },
          counselingSession: {
            findMany: vi.fn().mockImplementation(async () => [
              {
                id: 'cs-1',
                sessionNumber: 'CS-001',
                studentId: STUDENT_A,
                student: { id: STUDENT_A, nameBn: 'মুহাম্মদ আব্দুল্লাহ', nameEn: 'Muhammad Abdullah' },
                counselorId: COUNSELOR_USER,
                counselor: { id: COUNSELOR_USER, fullName: 'Counselor Name' },
                sessionDate: new Date('2026-11-01'),
                sessionType: 'INDIVIDUAL',
                sharedSummary: 'Progress is positive',
                isSharedWithGuardian: false,
                isSharedWithStudent: false,
                createdAt: new Date('2026-11-01'),
              },
            ]),
            findFirst: vi.fn().mockResolvedValue({
              id: 'cs-1',
              counselorId: COUNSELOR_USER,
            }),
            count: vi.fn().mockResolvedValue(1),
            update: vi.fn().mockResolvedValue({}),
            deleteMany: vi.fn().mockResolvedValue({ count: 2 }),
          },
          counselingBreakGlass: {
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const bg = { id: `bg-${dbBreakGlasses.length + 1}`, ...data };
              dbBreakGlasses.push(bg);
              return bg;
            }),
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                dbBreakGlasses.find(
                  (bg) =>
                    bg.tenantId === tenantId &&
                    bg.principalId === where.principalId &&
                    bg.studentId === where.studentId &&
                    bg.isActive &&
                    new Date(bg.expiresAt) > new Date(),
                ) || null
              );
            }),
            updateMany: vi.fn().mockImplementation(async ({ where, data }: any) => {
              let updatedCount = 0;
              for (const bg of dbBreakGlasses) {
                if (
                  bg.tenantId === tenantId &&
                  bg.principalId === where.principalId &&
                  bg.studentId === where.studentId &&
                  bg.isActive === where.isActive
                ) {
                  Object.assign(bg, data);
                  updatedCount++;
                }
              }
              return { count: updatedCount };
            }),
          },
          studentHealthRecord: {
            findMany: vi.fn().mockResolvedValue([]),
            deleteMany: vi.fn().mockResolvedValue({ count: 3 }),
          },
          disciplineIncident: {
            findMany: vi.fn().mockResolvedValue([]),
            deleteMany: vi.fn().mockResolvedValue({ count: 4 }),
          },
          welfareRetentionPolicy: {
            findUnique: vi.fn().mockResolvedValue({
              disciplineRetentionDays: 365,
              healthRetentionDays: 365,
              counselingRetentionDays: 180,
              hardDeleteGraceDays: 90,
            }),
            upsert: vi.fn().mockResolvedValue({}),
          },
        };
        return op(tx);
      }),
    };

    promotionService = new PromotionService(
      mockTenantDb,
      mockAuditService,
      mockStudentsPublicService,
      mockAttendanceApi,
      mockExamsApi,
      mockFinanceApi,
    );

    certificateCounterService = new CertificateCounterService();
    certificatesService = new CertificatesService(
      mockTenantDb,
      mockAuditService,
      certificateCounterService,
      new CertificatePdfService(),
      mockStudentsPublicService,
      mockFinanceApi,
    );

    idCardTokenService = new IdCardTokenService(mockConfigService);
    idCardsService = new IdCardsService(
      mockTenantDb,
      mockAuditService,
      idCardTokenService,
      new IdCardPdfService(),
      mockStudentsPublicService,
    );

    counselingService = new CounselingService(
      mockTenantDb,
      mockAuditService,
      fieldEncryption,
      mockAccessLogger,
      mockStudentsPublicService,
    );

    welfareRetentionService = new WelfareRetentionService(
      mockTenantDb,
      mockAuditService,
      fieldEncryption,
    );
  });

  // =========================================================================
  // Finding 1: Unissued Certificate Verification Reject
  // =========================================================================
  it('CRITICAL FIX: unissued (REQUESTED / APPROVED) certificate is rejected on public verification', async () => {
    // Certificate is APPROVED but NOT yet ISSUED
    dbCertificates.push({
      id: 'cert-1',
      tenantId: TENANT_A,
      studentId: STUDENT_A,
      typeCode: 'TRANSFER_CERTIFICATE',
      certificateNumber: 'TC-2026-00001',
      verificationCode: 'UNISSUED-CODE-12345',
      status: 'APPROVED',
      isDuplicate: false,
      duplicateCount: 0,
    });

    const result = await certificatesService.verifyCertificatePublic(
      TENANT_A,
      'UNISSUED-CODE-12345',
    );
    expect(result.isValid).toBe(false);
    expect(result.status).toBe('INVALID_STATUS');
    expect(result.message).toContain('ইস্যু করা হয়নি');
  });

  // =========================================================================
  // Finding 2: Student Name Masking for Data Minimization
  // =========================================================================
  it('HIGH FIX: public verification endpoint masks student full name to prevent scraping', async () => {
    dbCertificates.push({
      id: 'cert-2',
      tenantId: TENANT_A,
      studentId: STUDENT_A,
      typeCode: 'BONAFIDE',
      certificateNumber: 'BON-2026-00002',
      verificationCode: 'VALID-CODE-99999',
      status: 'ISSUED',
      issuedAt: new Date('2026-11-10'),
      isDuplicate: false,
      duplicateCount: 0,
    });

    const result = await certificatesService.verifyCertificatePublic(TENANT_A, 'VALID-CODE-99999');
    expect(result.isValid).toBe(true);
    expect(result.status).toBe('VALID');
    // Name must be masked, not raw plaintext
    expect(result.studentName).not.toBe('মুহাম্মদ আব্দুল্লাহ');
    expect(result.studentName).toContain('*');
  });

  // =========================================================================
  // Finding 3: Promotion Batch Concurrency & Rollback Window Check
  // =========================================================================
  it('HIGH FIX: promotion rollback strictly fails if committedAt is missing or window expired', async () => {
    // 1. Missing committedAt throws
    dbPromotionBatches.push({
      id: 'batch-no-time',
      tenantId: TENANT_A,
      status: 'COMMITTED',
      fromLevelId: 'lvl-1',
      committedAt: null,
      studentActions: [],
    });

    await expect(
      promotionService.rollbackPromotion(
        TENANT_A,
        { batchId: 'batch-no-time', reason: 'Audit rollback' },
        PRINCIPAL_ADMIN,
      ),
    ).rejects.toThrow(BadRequestException);

    // 2. Expired window (10 days old when window is 7 days)
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    dbPromotionBatches.push({
      id: 'batch-expired',
      tenantId: TENANT_A,
      status: 'COMMITTED',
      fromLevelId: 'lvl-1',
      committedAt: tenDaysAgo,
      studentActions: [],
    });

    await expect(
      promotionService.rollbackPromotion(
        TENANT_A,
        { batchId: 'batch-expired', reason: 'Late rollback' },
        PRINCIPAL_ADMIN,
      ),
    ).rejects.toThrow(/Rollback window of 7 days has expired/);
  });

  it('HIGH FIX: promotion commit and rollback acquire transaction advisory lock', async () => {
    dbPromotionBatches.push({
      id: 'batch-lock-test',
      tenantId: TENANT_A,
      status: 'PREVIEWED',
      fromLevelId: 'lvl-1',
      toAcademicYearId: 'year-2027',
      studentActions: [],
    });

    await promotionService.commitPromotion(
      TENANT_A,
      { batchId: 'batch-lock-test' },
      PRINCIPAL_ADMIN,
    );

    expect(rawQueriesExecuted.some((q) => q.includes('pg_advisory_xact_lock'))).toBe(true);
  });

  // =========================================================================
  // Finding 4: Expired or Non-Active ID Card Rejection & Name Masking
  // =========================================================================
  it('HIGH FIX: public ID card verification rejects expired cards and masks holder name', async () => {
    // 1. Expired card: token signature is cryptographically valid (future token expiry), but card.expiryDate in DB has passed
    const futureTokenExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const expiredCardToken = idCardTokenService.generateOpaqueToken(
      'card-expired',
      TENANT_A,
      futureTokenExpiry,
    );

    const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000); // 1 day ago
    dbIdCards.push({
      id: 'card-expired',
      tenantId: TENANT_A,
      studentId: STUDENT_A,
      cardNumber: 'CARD-EXP-001',
      opaqueSignedToken: expiredCardToken,
      cardHolderType: 'STUDENT',
      status: 'ACTIVE',
      issueDate: new Date('2025-01-01'),
      expiryDate: pastDate,
    });

    const expResult = await idCardsService.verifyOpaqueTokenPublic(TENANT_A, expiredCardToken);
    expect(expResult.isValid).toBe(false);
    expect(expResult.status).toBe('EXPIRED');

    // 2. Active valid card masks holder name
    const futureDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    const activeCardToken = idCardTokenService.generateOpaqueToken(
      'card-active',
      TENANT_A,
      futureDate,
    );

    dbIdCards.push({
      id: 'card-active',
      tenantId: TENANT_A,
      studentId: STUDENT_A,
      cardNumber: 'CARD-ACT-002',
      opaqueSignedToken: activeCardToken,
      cardHolderType: 'STUDENT',
      status: 'ACTIVE',
      issueDate: new Date('2026-01-01'),
      expiryDate: futureDate,
    });

    const actResult = await idCardsService.verifyOpaqueTokenPublic(TENANT_A, activeCardToken);
    expect(actResult.isValid).toBe(true);
    expect(actResult.status).toBe('ACTIVE');
    expect(actResult.holderName).not.toBe('সাদিয়া ইসলাম');
    expect(actResult.holderName).toContain('*');
  });

  // =========================================================================
  // Finding 5: Welfare Access Logging on Session List Queries
  // =========================================================================
  it('HIGH FIX: counseling listSessions emits welfare access logs for student and break-glass reads', async () => {
    // Counselor querying student-specific sessions
    await counselingService.listSessions(
      TENANT_A,
      { studentId: STUDENT_A, page: 1, limit: 20 },
      PRINCIPAL_COUNSELOR,
    );

    expect(mockAccessLogger.logAccess).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT_A,
        studentId: STUDENT_A,
        module: 'COUNSELING',
        action: 'READ',
        reasonCode: 'SESSION_LIST',
      }),
    );
  });

  // =========================================================================
  // Finding 6: Break-Glass Token Accumulation Prevention
  // =========================================================================
  it('HIGH FIX: requesting break-glass deactivates prior active grants for same student', async () => {
    // First activation
    await counselingService.requestBreakGlass(
      TENANT_A,
      { studentId: STUDENT_A, reason: 'First emergency concern', durationMinutes: 60 },
      PRINCIPAL_HEAD,
    );
    expect(dbBreakGlasses).toHaveLength(1);
    expect(dbBreakGlasses[0].isActive).toBe(true);

    // Second activation for same student by same principal
    await counselingService.requestBreakGlass(
      TENANT_A,
      { studentId: STUDENT_A, reason: 'Second emergency follow-up', durationMinutes: 60 },
      PRINCIPAL_HEAD,
    );

    expect(dbBreakGlasses).toHaveLength(2);
    // Prior token must be deactivated
    expect(dbBreakGlasses[0].isActive).toBe(false);
    expect(dbBreakGlasses[1].isActive).toBe(true);
  });

  // =========================================================================
  // Finding 7: Welfare Retention Purges Soft-Deleted Health Records
  // =========================================================================
  it('HIGH FIX: retention cleanup job hard deletes soft-deleted health records past grace period', async () => {
    const result = await welfareRetentionService.runRetentionCleanup(TENANT_A, PRINCIPAL_ADMIN);

    expect(result.hardDeletedHealthCount).toBe(3);
    expect(result.hardDeletedDisciplineCount).toBe(4);
    expect(result.hardDeletedCounselingCount).toBe(2);
  });
});
