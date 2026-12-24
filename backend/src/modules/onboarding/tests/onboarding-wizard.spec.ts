import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MigrationBatchStatus,
  MigrationEntityType,
  OnboardingStatus,
  OnboardingStep,
  TenantStatus,
} from '@prisma/client';
import { LegacyMigrationService } from '../services/legacy-migration.service.js';
import { OnboardingWizardService } from '../services/onboarding-wizard.service.js';
import { TenantOnboardingController } from '../controllers/tenant-onboarding.controller.js';

describe('Onboarding Wizard & Legacy Migration Tests', () => {
  const TENANT_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const ACTOR_USER_ID = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const ADMIN_USER_ID = 'cccccccc-cccc-cccc-cccc-cccccccccccc';

  let mockTenantDb: any;
  let mockAuditService: any;
  let mockAcademicTemplateService: any;
  let mockStudentLedgerService: any;
  let mockFieldEncryptionService: any;
  let mockEventBus: any;

  let wizardService: OnboardingWizardService;
  let migrationService: LegacyMigrationService;

  beforeEach(() => {
    mockTenantDb = {
      run: vi.fn(),
      runPlatform: vi.fn(),
    };
    mockAuditService = {
      record: vi.fn().mockResolvedValue(undefined),
    };
    mockAcademicTemplateService = {
      previewTemplate: vi.fn().mockReturnValue({
        name: 'Standard Secondary School',
        levels: [{ name: 'Class 6', code: 'CLS-6', orderIndex: 6 }],
        shifts: [{ name: 'Morning', startTime: '08:00', endTime: '13:00' }],
      }),
      applyTemplate: vi.fn().mockResolvedValue({
        createdLevels: 1,
        createdShifts: 1,
      }),
    };
    mockStudentLedgerService = {
      recordEntry: vi.fn().mockImplementation((tx, input) => {
        return Promise.resolve({
          id: 'ledger-entry-uuid-1',
          tenantId: input.tenantId,
          studentId: input.studentId,
          amount: input.amountPoisha,
          direction: input.direction,
          entryType: input.entryType,
        });
      }),
    };
    mockFieldEncryptionService = {
      encrypt: vi.fn().mockReturnValue('encrypted_blob'),
      computeBlindIndex: vi.fn().mockReturnValue('mock_bidx'),
    };
    mockEventBus = {
      emitTenantProvisioned: vi.fn(),
      emitStepCompleted: vi.fn(),
      emitTemplateApplied: vi.fn(),
      emitGoLiveSubmitted: vi.fn(),
      emitGoLiveApproved: vi.fn(),
      emitMigrationCommitted: vi.fn(),
      emitMigrationRolledBack: vi.fn(),
    };

    wizardService = new OnboardingWizardService(
      mockTenantDb,
      mockAuditService,
      mockAcademicTemplateService,
      mockEventBus as any,
    );

    migrationService = new LegacyMigrationService(
      mockTenantDb,
      mockAuditService,
      mockStudentLedgerService,
      mockFieldEncryptionService,
      mockEventBus as any,
    );
  });

  describe('1. Wizard Steps Idempotency & Progression', () => {
    it('initializes checklist with 8 steps and calculates percentage accurately', async () => {
      const mockTx = {
        tenantOnboardingChecklist: {
          findUnique: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockResolvedValue({
            id: 'chk-1',
            tenantId: TENANT_ID,
            currentStep: OnboardingStep.BRANDING,
            status: OnboardingStatus.IN_PROGRESS,
            completedSteps: [],
            stepData: {},
          }),
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      const result = await wizardService.getChecklist(TENANT_ID);

      expect(result.currentStep).toBe(OnboardingStep.BRANDING);
      expect(result.steps.length).toBe(8);
      expect(result.progressPercentage).toBe(0);
      expect(result.completedSteps).toEqual([]);
    });

    it('updating a step idempotently preserves previous step data and advances to next step', async () => {
      const mockTx = {
        tenantOnboardingChecklist: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'chk-1',
            tenantId: TENANT_ID,
            currentStep: OnboardingStep.BRANDING,
            status: OnboardingStatus.IN_PROGRESS,
            completedSteps: [],
            stepData: {},
          }),
          update: vi.fn().mockResolvedValue({
            id: 'chk-1',
            tenantId: TENANT_ID,
            currentStep: OnboardingStep.ACADEMIC_TEMPLATE,
            completedSteps: [OnboardingStep.BRANDING],
            stepData: { [OnboardingStep.BRANDING]: { motto: 'Knowledge is Power' } },
          }),
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      await wizardService.updateStep(TENANT_ID, ACTOR_USER_ID, {
        step: OnboardingStep.BRANDING,
        data: { motto: 'Knowledge is Power' },
        markCompleted: true,
      });

      expect(mockTx.tenantOnboardingChecklist.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            currentStep: OnboardingStep.ACADEMIC_TEMPLATE,
            completedSteps: [OnboardingStep.BRANDING],
          }),
        }),
      );
      expect(mockAuditService.record).toHaveBeenCalled();
    });

    it('applying academic template idempotently calls AcademicTemplateService and marks ACADEMIC_TEMPLATE step', async () => {
      const mockTx = {
        tenantOnboardingChecklist: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'chk-1',
            tenantId: TENANT_ID,
            currentStep: OnboardingStep.ACADEMIC_TEMPLATE,
            status: OnboardingStatus.IN_PROGRESS,
            completedSteps: [OnboardingStep.BRANDING],
            stepData: {},
          }),
          update: vi.fn().mockResolvedValue({
            id: 'chk-1',
            tenantId: TENANT_ID,
            currentStep: OnboardingStep.GRADING_SYSTEM,
            completedSteps: [OnboardingStep.BRANDING, OnboardingStep.ACADEMIC_TEMPLATE],
            stepData: {
              [OnboardingStep.ACADEMIC_TEMPLATE]: { appliedTemplate: 'SCHOOL' },
            },
          }),
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      const res = await wizardService.applyTemplate(TENANT_ID, ACTOR_USER_ID, 'SCHOOL');

      expect(mockAcademicTemplateService.applyTemplate).toHaveBeenCalledWith(
        TENANT_ID,
        'SCHOOL',
        ACTOR_USER_ID,
        true,
      );
      expect(res.createdLevels).toBe(1);
      expect(mockEventBus.emitTemplateApplied).toHaveBeenCalled();
    });
  });

  describe('2. Go-Live Checklist Gate & Super Admin Approval', () => {
    it('rejects go-live review submission if prerequisite steps are incomplete', async () => {
      const mockTx = {
        tenantOnboardingChecklist: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'chk-1',
            tenantId: TENANT_ID,
            completedSteps: [OnboardingStep.BRANDING], // Missing ACADEMIC_TEMPLATE, GRADING_SYSTEM, FEE_STRUCTURE
            stepData: {},
          }),
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      await expect(
        wizardService.submitGoLiveReview(TENANT_ID, ACTOR_USER_ID, { notes: 'Ready to go live' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('allows go-live review submission when mandatory prerequisite steps are completed', async () => {
      const mockTx = {
        tenantOnboardingChecklist: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'chk-1',
            tenantId: TENANT_ID,
            completedSteps: [
              OnboardingStep.BRANDING,
              OnboardingStep.ACADEMIC_TEMPLATE,
              OnboardingStep.GRADING_SYSTEM,
              OnboardingStep.FEE_STRUCTURE,
            ],
            stepData: {},
          }),
          update: vi.fn().mockResolvedValue({
            id: 'chk-1',
            tenantId: TENANT_ID,
            status: OnboardingStatus.PENDING_APPROVAL,
          }),
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      await wizardService.submitGoLiveReview(TENANT_ID, ACTOR_USER_ID, { notes: 'Checklist done' });

      expect(mockTx.tenantOnboardingChecklist.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: OnboardingStatus.PENDING_APPROVAL,
          }),
        }),
      );
      expect(mockEventBus.emitGoLiveSubmitted).toHaveBeenCalled();
    });

    it('super admin approval switches tenant status to ACTIVE and activates trial subscription', async () => {
      const mockTx = {
        tenantOnboardingChecklist: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'chk-1',
            tenantId: TENANT_ID,
            status: OnboardingStatus.PENDING_APPROVAL,
            completedSteps: [
              OnboardingStep.BRANDING,
              OnboardingStep.ACADEMIC_TEMPLATE,
              OnboardingStep.GRADING_SYSTEM,
              OnboardingStep.FEE_STRUCTURE,
            ],
          }),
          update: vi.fn().mockResolvedValue({
            id: 'chk-1',
            status: OnboardingStatus.APPROVED,
          }),
        },
        tenant: {
          update: vi.fn().mockResolvedValue({ id: TENANT_ID, status: TenantStatus.ACTIVE }),
        },
        tenantSubscription: {
          findUnique: vi.fn().mockResolvedValue({ tenantId: TENANT_ID, status: 'TRIAL' }),
          update: vi.fn().mockResolvedValue({ tenantId: TENANT_ID, status: 'ACTIVE' }),
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      await wizardService.approveGoLive(TENANT_ID, ADMIN_USER_ID, { approved: true });

      expect(mockTx.tenant.update).toHaveBeenCalledWith({
        where: { id: TENANT_ID },
        data: { status: TenantStatus.ACTIVE },
      });
      expect(mockTx.tenantSubscription.update).toHaveBeenCalledWith({
        where: { tenantId: TENANT_ID },
        data: { status: 'ACTIVE' },
      });
      expect(mockEventBus.emitGoLiveApproved).toHaveBeenCalled();
    });
  });

  describe('3. Legacy Migration: Dry-Run, Balanced Ledger & Rollback', () => {
    it('dry-run identifies missing required fields and duplicate student codes', async () => {
      const mockTx = {
        student: {
          findMany: vi.fn().mockResolvedValue([{ studentCode: 'EXISTING-001' }]),
        },
        legacyMigrationBatch: {
          create: vi.fn().mockResolvedValue({
            id: 'batch-1',
            tenantId: TENANT_ID,
            status: MigrationBatchStatus.DRY_RUN_FAILED,
          }),
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      const rows = [
        {
          id_code: 'EXISTING-001',
          name_en: 'Rahim',
          name_bn: 'রহিম',
          phone: '01711111111',
          dob: '2012-01-01',
          gender: 'MALE',
        },
        {
          id_code: 'NEW-002',
          name_en: '',
          name_bn: 'করিম',
          phone: '01822222222',
          dob: '2012-02-02',
          gender: 'MALE',
        },
      ];

      const res = await migrationService.validateAndDryRun(TENANT_ID, ACTOR_USER_ID, {
        entityType: MigrationEntityType.STUDENTS,
        fileName: 'students.xlsx',
        columnMapping: {
          student_code: 'id_code',
          name_en: 'name_en',
          name_bn: 'name_bn',
          guardian_phone: 'phone',
          date_of_birth: 'dob',
          gender: 'gender',
        },
        rows,
      });

      expect(res.passed).toBe(false);
      expect(res.errors.some((e) => e.code === 'DUPLICATE_IN_DATABASE')).toBe(true);
      expect(res.errors.some((e) => e.code === 'REQUIRED_FIELD_MISSING')).toBe(true);
    });

    it('opening fee balances commit posts strictly balanced DEBIT entries to StudentLedgerService', async () => {
      const mockTx = {
        legacyMigrationBatch: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'batch-fees-1',
            tenantId: TENANT_ID,
            entityType: MigrationEntityType.OPENING_FEES,
            fileName: 'opening_dues.xlsx',
            validRows: 2,
            status: MigrationBatchStatus.DRY_RUN_PASSED,
            validationErrors: [],
          }),
          update: vi
            .fn()
            .mockImplementation((args) => Promise.resolve({ ...args.data, id: 'batch-fees-1' })),
        },
        student: {
          findMany: vi.fn().mockResolvedValue([
            { id: 'student-uuid-1', studentCode: 'STU-001' },
            { id: 'student-uuid-2', studentCode: 'STU-002' },
          ]),
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      const commitRes = await migrationService.commitBatch(TENANT_ID, ACTOR_USER_ID, {
        batchId: 'batch-fees-1',
      });

      expect(commitRes.status).toBe(MigrationBatchStatus.COMPLETED);
      expect(commitRes.importedRows).toBe(2);

      // Verify StudentLedgerService was invoked for both students with DEBIT charges
      expect(mockStudentLedgerService.recordEntry).toHaveBeenCalledTimes(2);
      expect(mockStudentLedgerService.recordEntry).toHaveBeenCalledWith(
        mockTx,
        expect.objectContaining({
          direction: 'DEBIT',
          entryType: 'INVOICE_CHARGE',
          studentId: 'student-uuid-1',
          amountPoisha: 500000n,
        }),
      );
    });

    it('rolling back opening fees posts compensating CREDIT REVERSAL entries to preserve ledger integrity', async () => {
      const rollbackWindowFuture = new Date(Date.now() + 12 * 3600 * 1000);
      const mockTx = {
        legacyMigrationBatch: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'batch-fees-1',
            tenantId: TENANT_ID,
            entityType: MigrationEntityType.OPENING_FEES,
            status: MigrationBatchStatus.COMPLETED,
            isRolledBack: false,
            rollbackWindowExpiresAt: rollbackWindowFuture,
            createdEntityIds: ['ledger-entry-uuid-1'],
          }),
          update: vi.fn().mockResolvedValue({
            id: 'batch-fees-1',
            status: MigrationBatchStatus.ROLLED_BACK,
            isRolledBack: true,
          }),
        },
        studentLedgerEntry: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'ledger-entry-uuid-1',
            studentId: 'student-uuid-1',
            amount: 500000n,
          }),
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      const res = await migrationService.rollbackBatch(TENANT_ID, ACTOR_USER_ID, {
        batchId: 'batch-fees-1',
        reason: 'Incorrect carryover arrears file uploaded',
      });

      expect(res.isRolledBack).toBe(true);
      expect(res.rolledBackRows).toBe(1);

      // Verify compensating REVERSAL entry
      expect(mockStudentLedgerService.recordEntry).toHaveBeenCalledWith(
        mockTx,
        expect.objectContaining({
          direction: 'CREDIT',
          entryType: 'REVERSAL',
          amountPoisha: 500000n,
          studentId: 'student-uuid-1',
        }),
      );
    });

    it('fails to rollback if the rollback window has expired', async () => {
      const rollbackExpiredPast = new Date(Date.now() - 3600 * 1000);
      const mockTx = {
        legacyMigrationBatch: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'batch-fees-1',
            tenantId: TENANT_ID,
            entityType: MigrationEntityType.OPENING_FEES,
            status: MigrationBatchStatus.COMPLETED,
            isRolledBack: false,
            rollbackWindowExpiresAt: rollbackExpiredPast,
            createdEntityIds: ['ledger-entry-uuid-1'],
          }),
        },
      };
      mockTenantDb.run.mockImplementation(async (tenantId: string, fn: any) => fn(mockTx));

      await expect(
        migrationService.rollbackBatch(TENANT_ID, ACTOR_USER_ID, {
          batchId: 'batch-fees-1',
          reason: 'Too late to rollback',
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('6. Hardened Staged Migration & Strict Validation Security', () => {
    it('commits real staged CSV STUDENTS rows with encrypted PII rather than hardcoded placeholders', async () => {
      const createdPayloads: any[] = [];
      let savedBatchRecord: any = null;

      const mockTx = {
        legacyMigrationBatch: {
          create: vi.fn().mockImplementation(async ({ data }: any) => {
            savedBatchRecord = {
              id: 'batch-staged-students-1',
              ...data,
              status: MigrationBatchStatus.DRY_RUN_PASSED,
            };
            return savedBatchRecord;
          }),
          findUnique: vi.fn().mockImplementation(async () => savedBatchRecord),
          update: vi.fn().mockImplementation(async ({ data }: any) => {
            savedBatchRecord = { ...savedBatchRecord, ...data };
            return savedBatchRecord;
          }),
        },
        student: {
          findMany: vi.fn().mockResolvedValue([]),
          create: vi.fn().mockImplementation(async ({ data }: any) => {
            createdPayloads.push(data);
            return { id: 'stu-real-1', ...data };
          }),
        },
      };
      mockTenantDb.run.mockImplementation(async (_tid: string, fn: any) => fn(mockTx));

      const dryRunResult = await migrationService.validateAndDryRun(TENANT_ID, ACTOR_USER_ID, {
        entityType: MigrationEntityType.STUDENTS,
        fileName: 'class6_students.csv',
        columnMapping: {
          student_code: 'student_code',
          name_en: 'name_en',
          name_bn: 'name_bn',
          gender: 'gender',
          date_of_birth: 'date_of_birth',
          guardian_phone: 'guardian_phone',
          national_id_or_brn: 'national_id_or_brn',
        },
        rows: [
          {
            student_code: 'STD-2026-009',
            name_en: 'Nusrat Jahan',
            name_bn: 'নুসরাত জাহান',
            gender: 'FEMALE',
            date_of_birth: '2014-05-12',
            guardian_phone: '01712345678',
            national_id_or_brn: '20141234567890123',
          },
        ],
      });

      expect(dryRunResult.errorRows).toBe(0);
      expect(dryRunResult.passed).toBe(true);

      const commitResult = await migrationService.commitBatch(TENANT_ID, ACTOR_USER_ID, {
        batchId: 'batch-staged-students-1',
      });

      expect(commitResult.importedRows).toBe(1);
      expect(createdPayloads).toHaveLength(1);
      expect(createdPayloads[0]).toMatchObject({
        tenantId: TENANT_ID,
        studentCode: 'STD-2026-009',
        nameEn: 'Nusrat Jahan',
        nameBn: 'নুসরাত জাহান',
        gender: 'FEMALE',
        birthRegNo: 'encrypted_blob',
        birthRegNoBidx: 'mock_bidx',
      });
      expect(createdPayloads[0].nameEn).not.toContain('Legacy Student');
    });

    it('commits real staged CSV OPENING_FEES amounts for matching student codes', async () => {
      let savedFeeBatch: any = null;
      const mockTx = {
        legacyMigrationBatch: {
          create: vi.fn().mockImplementation(async ({ data }: any) => {
            savedFeeBatch = {
              id: 'batch-staged-fees-1',
              ...data,
              status: MigrationBatchStatus.DRY_RUN_PASSED,
            };
            return savedFeeBatch;
          }),
          findUnique: vi.fn().mockImplementation(async () => savedFeeBatch),
          update: vi.fn().mockImplementation(async ({ data }: any) => {
            savedFeeBatch = { ...savedFeeBatch, ...data };
            return savedFeeBatch;
          }),
        },
        student: {
          findMany: vi.fn().mockResolvedValue([
            {
              id: 'stu-lookup-99',
              studentCode: 'STD-2026-099',
            },
          ]),
          findFirst: vi.fn().mockResolvedValue({
            id: 'stu-lookup-99',
            studentCode: 'STD-2026-099',
          }),
        },
      };
      mockTenantDb.run.mockImplementation(async (_tid: string, fn: any) => fn(mockTx));

      await migrationService.validateAndDryRun(TENANT_ID, ACTOR_USER_ID, {
        entityType: MigrationEntityType.OPENING_FEES,
        fileName: 'opening_dues.csv',
        columnMapping: {
          student_code: 'student_code',
          amount_poisha: 'amount_poisha',
        },
        rows: [
          {
            student_code: 'STD-2026-099',
            amount_poisha: '125000',
          },
        ],
      });

      await migrationService.commitBatch(TENANT_ID, ACTOR_USER_ID, {
        batchId: 'batch-staged-fees-1',
      });

      expect(mockStudentLedgerService.recordEntry).toHaveBeenCalledWith(
        mockTx,
        expect.objectContaining({
          tenantId: TENANT_ID,
          studentId: 'stu-lookup-99',
          amountPoisha: 125000n,
          direction: 'DEBIT',
          entryType: 'INVOICE_CHARGE',
        }),
      );
    });

    it('rejects sendTestNotification when recipientPhone is missing for SMS channel', async () => {
      await expect(
        wizardService.sendTestNotification(TENANT_ID, ACTOR_USER_ID, {
          channel: 'SMS',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects unknown extra fields (.strict()) and invalid template query params with BadRequestException in controller', async () => {
      const controller = new TenantOnboardingController(wizardService, migrationService);
      const mockReq = {
        user: { tenantId: TENANT_ID, sub: ACTOR_USER_ID, id: ACTOR_USER_ID },
      } as any;

      await expect(
        controller.updateStep(
          {
            step: OnboardingStep.BRANDING,
            data: { shortName: 'Demo' },
            markCompleted: true,
            unexpectedTenantIdOverride: 'evil-tenant',
          },
          mockReq,
        ),
      ).rejects.toThrow(BadRequestException);

      expect(() => controller.previewTemplate({ type: 'X' })).toThrow(BadRequestException);
      expect(() => controller.previewTemplate({ type: 'SCHOOL', extraField: 'injected' })).toThrow(
        BadRequestException,
      );
    });

    it('binds transaction-local app.tenant_id before inserting into FORCE RLS tables during provisionTenant', async () => {
      const callOrder: string[] = [];
      const createdTenantId = '99999999-9999-4999-8999-999999999999';

      const mockTx = {
        $executeRaw: vi.fn().mockImplementation(async () => {
          callOrder.push('set_config');
          return 1;
        }),
        tenant: {
          findFirst: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockImplementation(async () => {
            callOrder.push('tenant.create');
            return {
              id: createdTenantId,
              subdomain: 'moynamoti-school',
              name: 'Moynamoti School',
            };
          }),
        },
        branch: {
          create: vi.fn().mockImplementation(async () => {
            callOrder.push('branch.create');
            return { id: 'br-1' };
          }),
        },
        user: {
          create: vi.fn().mockImplementation(async () => {
            callOrder.push('user.create');
            return { id: 'usr-1', email: 'principal@example.com' };
          }),
        },
        role: {
          findFirst: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockImplementation(async () => {
            callOrder.push('role.create');
            return { id: 'role-principal-1', name: 'PRINCIPAL' };
          }),
        },
        userRole: {
          create: vi.fn().mockImplementation(async () => {
            callOrder.push('userRole.create');
            return { id: 'ur-1' };
          }),
        },
        tenantOnboardingChecklist: {
          create: vi.fn().mockImplementation(async () => {
            callOrder.push('checklist.create');
            return { id: 'chk-1' };
          }),
        },
        subscriptionPlanVersion: {
          findFirst: vi.fn().mockResolvedValue(null),
        },
      };

      mockTenantDb.runPlatform.mockImplementation(async (_ctx: any, fn: any) => fn(mockTx));

      const result = await wizardService.provisionTenant(ADMIN_USER_ID, {
        name: 'Moynamoti School',
        nameBn: 'ময়নামতি স্কুল',
        subdomain: 'moynamoti-school',
        type: 'SCHOOL' as any,
        plan: 'STANDARD' as any,
        contactEmail: 'principal@example.com',
        contactPhone: '+8801700000000',
        principalName: 'Samiul Hosain',
        principalEmail: 'principal@example.com',
        principalPhone: '+8801700000000',
        isDemo: false,
      });

      expect(result.tenantId).toBe(createdTenantId);
      expect(mockTx.$executeRaw).toHaveBeenCalledTimes(1);
      expect(callOrder.indexOf('tenant.create')).toBeLessThan(callOrder.indexOf('set_config'));
      expect(callOrder.indexOf('set_config')).toBeLessThan(callOrder.indexOf('branch.create'));
      expect(callOrder.indexOf('set_config')).toBeLessThan(callOrder.indexOf('user.create'));
      expect(callOrder.indexOf('set_config')).toBeLessThan(callOrder.indexOf('role.create'));
      expect(callOrder.indexOf('set_config')).toBeLessThan(callOrder.indexOf('userRole.create'));
    });
  });
});
