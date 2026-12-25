import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfigService } from '../../../core/config/config.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import { DevFakeCaptchaAdapter } from '../adapters/captcha.adapter.js';
import { submitApplicationSchema } from '../dto/submit-application.dto.js';
import { ApplicationPermissionsGuard } from '../guards/application-permissions.guard.js';
import { TenantApplicationsRetentionService } from '../services/tenant-applications-retention.service.js';
import { TenantApplicationsService } from '../services/tenant-applications.service.js';
import {
  APPLICATION_AUDIT_ACTIONS,
  APPLICATION_PERMISSIONS,
  TENANT_APPLICATION_CONSTANTS,
} from '../tenant-applications.constants.js';

describe('Tenant Applications Module (backend/src/modules/tenant-applications)', () => {
  let tenantDb: any;
  let auditService: any;
  let fieldEncryption: FieldEncryptionService;
  let notificationsPublicService: any;
  let onboardingPublicApi: any;
  let subscriptionsPublicService: any;
  let captchaAdapter: DevFakeCaptchaAdapter;
  let service: TenantApplicationsService;
  let retentionService: TenantApplicationsRetentionService;
  let guard: ApplicationPermissionsGuard;

  const validApplicationInput = {
    nameBn: 'ধানমন্ডি মডেল স্কুল',
    nameEn: 'Dhanmondi Model School',
    institutionType: 'school' as const,
    district: 'Dhaka',
    address: 'Road 8A, Dhanmondi, Dhaka',
    studentCountEstimate: 500,
    contactName: 'Md. Abdul Karim',
    contactRole: 'Principal',
    phone: '01712345678',
    email: 'principal@dhanmondischool.edu.bd',
    preferredPlan: 'STANDARD',
    message: 'We want to migrate from legacy Excel sheets to Smart Campus.',
    consent: true as const,
    captchaToken: 'valid-test-captcha-token',
  };

  const activePlansMock = [
    {
      tier: 'BASIC',
      code: 'BASIC',
      name: 'Starter Plan',
      nameBn: 'স্টার্টার প্যাকেজ',
      description: 'Ideal for small schools',
      perStudentMonthlyPoisha: 1000,
      minimumMonthlyFeePoisha: 100000,
      annualDiscountBasisPoints: 1500,
      oneTimeSetupFeePoisha: 500000,
      trialPeriodDays: 14,
      includedModules: ['core', 'students', 'attendance'],
      notes: {
        sms: 'SMS usage is billed separately.',
        hardware: 'Biometric devices sold separately.',
      },
    },
    {
      tier: 'STANDARD',
      code: 'STANDARD',
      name: 'Standard Campus',
      nameBn: 'স্ট্যান্ডার্ড ক্যাম্পাস',
      description: 'Full school suite',
      perStudentMonthlyPoisha: 1500,
      minimumMonthlyFeePoisha: 200000,
      annualDiscountBasisPoints: 1500,
      oneTimeSetupFeePoisha: 1000000,
      trialPeriodDays: 30,
      includedModules: ['core', 'students', 'attendance', 'finance', 'exams'],
      notes: {
        sms: 'SMS usage is billed separately.',
        hardware: 'Biometric devices sold separately.',
      },
    },
  ];

  beforeEach(() => {
    // 1. Config Service for FieldEncryptionService (AES-256-GCM + Blind Index Key)
    const configService = {
      get: vi.fn((key: string) => {
        if (key === 'encryptionKey') {
          return {
            unwrap: () => '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
          };
        }
        if (key === 'blindIndexKey') {
          return {
            unwrap: () => 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
          };
        }
        if (key === 'nodeEnv') return 'test';
        return null;
      }),
    } as unknown as ConfigService;

    fieldEncryption = new FieldEncryptionService(configService);

    // 2. Mock Audit Service
    auditService = {
      record: vi.fn().mockResolvedValue({ id: 'audit-1' }),
    };

    // 3. Mock Notifications Public Service
    notificationsPublicService = {
      sendPlatformAlert: vi.fn().mockResolvedValue(undefined),
    };

    // 4. Mock Onboarding Public Api
    onboardingPublicApi = {
      provisionTenant: vi.fn().mockResolvedValue({
        tenantId: '99999999-9999-4999-8999-999999999999',
        subdomain: 'dhanmondi-model-school',
        name: 'Dhanmondi Model School',
        isDemo: false,
        principalEmail: 'principal@dhanmondischool.edu.bd',
      }),
    };

    // 5. Mock Subscriptions Public Service
    subscriptionsPublicService = {
      getActivePlans: vi.fn().mockResolvedValue(activePlansMock),
    };

    // 6. Real Fake Captcha Adapter
    captchaAdapter = new DevFakeCaptchaAdapter();

    // 7. Mock TenantDbService
    tenantDb = {
      runPlatform: vi.fn().mockImplementation(async (_meta, callback) => {
        const txMock = {
          tenantApplicationBlocklist: {
            findFirst: vi.fn().mockResolvedValue(null),
            findMany: vi.fn().mockResolvedValue([]),
            count: vi.fn().mockResolvedValue(0),
            upsert: vi.fn().mockImplementation(({ create }) => ({
              id: 'blocklist-1',
              ...create,
              createdAt: new Date(),
            })),
            delete: vi.fn().mockResolvedValue({ id: 'blocklist-1' }),
            findUnique: vi.fn().mockResolvedValue({ id: 'blocklist-1', type: 'IP_HASH' }),
          },
          tenantApplication: {
            findFirst: vi.fn().mockResolvedValue(null),
            findMany: vi.fn().mockResolvedValue([]),
            count: vi.fn().mockResolvedValue(0),
            findUnique: vi.fn().mockResolvedValue(null),
            update: vi.fn().mockImplementation(({ where, data }) => ({
              id: where.id,
              ...data,
            })),
            updateMany: vi.fn().mockResolvedValue({ count: 2 }),
          },
          tenantApplicationNote: {
            create: vi.fn().mockImplementation(({ data }) => ({
              id: 'note-1',
              ...data,
              createdAt: new Date(),
            })),
            deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
          },
          $queryRaw: vi.fn().mockResolvedValue([{ submit_tenant_application: 'app-uuid-1234' }]),
        };
        return callback(txMock);
      }),
    };

    service = new TenantApplicationsService(
      tenantDb,
      auditService,
      fieldEncryption,
      notificationsPublicService,
      onboardingPublicApi,
      subscriptionsPublicService,
      captchaAdapter,
    );

    retentionService = new TenantApplicationsRetentionService(tenantDb, auditService);

    guard = new ApplicationPermissionsGuard();
  });

  describe('1. Public Schema Validation & Anti-Bot Protection', () => {
    it('accepts valid Bengali and English application payload', () => {
      const parsed = submitApplicationSchema.parse(validApplicationInput);
      expect(parsed.nameBn).toBe('ধানমন্ডি মডেল স্কুল');
      expect(parsed.nameEn).toBe('Dhanmondi Model School');
      expect(parsed.consent).toBe(true);
      expect(parsed.preferredPlan).toBe('STANDARD');
      expect(parsed.institutionTypes).toEqual(['school']);
    });

    it('accepts multiple institution types (e.g. KG + School), deduplicates, and rejects empty/invalid lists', async () => {
      const parsedMulti = submitApplicationSchema.parse({
        ...validApplicationInput,
        institutionType: 'kg',
        institutionTypes: ['kg', 'school', 'kg'],
      });
      expect(parsedMulti.institutionType).toBe('kg');
      expect(parsedMulti.institutionTypes).toEqual(['kg', 'school']);

      // Negative: empty institutionTypes array must be rejected
      expect(() =>
        submitApplicationSchema.parse({
          ...validApplicationInput,
          institutionType: undefined,
          institutionTypes: [],
        }),
      ).toThrow();

      // Negative: invalid type inside institutionTypes must be rejected
      expect(() =>
        submitApplicationSchema.parse({
          ...validApplicationInput,
          institutionTypes: ['kg', 'university'],
        }),
      ).toThrow();

      // Service persists & audits all selected institutionTypes
      const result = await service.submitApplication(parsedMulti, '203.0.113.15');
      expect(result.success).toBe(true);
      expect(auditService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          newValues: expect.objectContaining({
            institutionType: 'KG',
            institutionTypes: ['KG', 'SCHOOL'],
          }),
        }),
      );
      expect(notificationsPublicService.sendPlatformAlert).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('(KG, SCHOOL)'),
        }),
      );
    });

    it('rejects payload with unknown fields (deny unknown fields allowlist check)', () => {
      const payloadWithInjectedField = {
        ...validApplicationInput,
        injectedRole: 'SUPER_ADMIN',
        bypassPayment: true,
      };

      expect(() => submitApplicationSchema.parse(payloadWithInjectedField)).toThrow();
    });

    it('rejects payload if consent checkbox is false or missing', () => {
      const noConsent = { ...validApplicationInput, consent: false };
      expect(() => submitApplicationSchema.parse(noConsent)).toThrow();
    });

    it('rejects invalid Bangladeshi mobile number', () => {
      const badPhone = { ...validApplicationInput, phone: '01234567890' }; // 012 is invalid in BD
      expect(() => submitApplicationSchema.parse(badPhone)).toThrow();
    });

    it('normalizes Unicode strings using NFKC', () => {
      // Decomposed characters get normalized
      const decomposedName = 'A\u0301bc';
      const parsed = submitApplicationSchema.parse({
        ...validApplicationInput,
        nameEn: decomposedName,
      });
      expect(parsed.nameEn).toBe(decomposedName.normalize('NFKC'));
    });

    it('silently drops bot submission when honeypot websiteUrl is filled', async () => {
      const honeypotBotInput = {
        ...validApplicationInput,
        websiteUrl: 'https://spam-bot.xyz',
      };

      const result = await service.submitApplication(honeypotBotInput, '198.51.100.1');

      expect(result.success).toBe(true);
      expect(result.message).toBe(TENANT_APPLICATION_CONSTANTS.GENERIC_SUCCESS_MESSAGE);
      // DB was never called
      expect(tenantDb.runPlatform).not.toHaveBeenCalled();
    });

    it('rejects submission with invalid CAPTCHA token', async () => {
      const badCaptchaInput = {
        ...validApplicationInput,
        captchaToken: 'invalid-captcha-token',
      };

      await expect(service.submitApplication(badCaptchaInput, '127.0.0.1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('rejects submission if preferred plan is not active in subscription plans', async () => {
      const badPlanInput = {
        ...validApplicationInput,
        preferredPlan: 'NON_EXISTENT_ULTRA_TIER',
      };

      await expect(service.submitApplication(badPlanInput, '127.0.0.1')).rejects.toThrow(
        /not an active subscription plan/,
      );
    });
  });

  describe('2. Public Submission Security: Encryption, Restricted Function, Alerts', () => {
    it('encrypts contact phone and email, calls restricted function, records audit and alerts support team', async () => {
      const result = await service.submitApplication(validApplicationInput, '203.0.113.15');

      expect(result.success).toBe(true);
      expect(result.message).toBe(TENANT_APPLICATION_CONSTANTS.GENERIC_SUCCESS_MESSAGE);

      // Audit recorded
      expect(auditService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          action: APPLICATION_AUDIT_ACTIONS.SUBMITTED,
          entityType: 'TenantApplication',
        }),
      );

      // Notification sent to platform support without PII (no phone, no email)
      expect(notificationsPublicService.sendPlatformAlert).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: expect.stringContaining('Dhanmondi Model School'),
          message: expect.stringContaining('Estimated student count: 500'),
        }),
      );

      // Verify no PII in platform alert message
      const alertCall = notificationsPublicService.sendPlatformAlert.mock.calls[0][0];
      expect(alertCall.message).not.toContain('01712345678');
      expect(alertCall.message).not.toContain('principal@dhanmondischool.edu.bd');
    });

    it('suppresses active duplicate submission within 24 hours and returns generic success response', async () => {
      const findFirstSpy = vi.fn().mockResolvedValue({ id: 'existing-app-1', status: 'PENDING' });
      const queryRawSpy = vi.fn();

      // Mock existing active recent application in DB
      tenantDb.runPlatform.mockImplementationOnce(async (_meta: any, callback: any) => {
        const txMock = {
          tenantApplicationBlocklist: { findFirst: vi.fn().mockResolvedValue(null) },
          tenantApplication: {
            findFirst: findFirstSpy,
          },
          $queryRaw: queryRawSpy,
        };
        return callback(txMock);
      });

      const result = await service.submitApplication(validApplicationInput, '203.0.113.15');

      expect(result.success).toBe(true);
      expect(result.message).toBe(TENANT_APPLICATION_CONSTANTS.GENERIC_SUCCESS_MESSAGE);
      expect(queryRawSpy).not.toHaveBeenCalled();
      expect(auditService.record).not.toHaveBeenCalled();

      // Ensure duplicate query only targets active (PENDING/CONTACTED) same-institution applications
      expect(findFirstSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: ['PENDING', 'CONTACTED'] },
            OR: [
              { nameEn: { equals: validApplicationInput.nameEn, mode: 'insensitive' } },
              { nameBn: { equals: validApplicationInput.nameBn, mode: 'insensitive' } },
            ],
          }),
        }),
      );
    });

    it('allows new submission when previous application was already approved or is a different institution', async () => {
      const findFirstSpy = vi.fn().mockResolvedValue(null);
      const queryRawSpy = vi
        .fn()
        .mockResolvedValue([{ submit_tenant_application: 'app-uuid-5678' }]);

      tenantDb.runPlatform.mockImplementationOnce(async (_meta: any, callback: any) => {
        const txMock = {
          tenantApplicationBlocklist: { findFirst: vi.fn().mockResolvedValue(null) },
          tenantApplication: {
            findFirst: findFirstSpy,
          },
          $queryRaw: queryRawSpy,
        };
        return callback(txMock);
      });

      const result = await service.submitApplication(validApplicationInput, '203.0.113.15');

      expect(result.success).toBe(true);
      expect(queryRawSpy).toHaveBeenCalledTimes(1);
      expect(auditService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          action: APPLICATION_AUDIT_ACTIONS.SUBMITTED,
          entityId: 'app-uuid-5678',
        }),
      );
      // Verify contactEmailBidx/contactPhoneBidx are not part of duplicate suppression OR filter
      const whereClause = findFirstSpy.mock.calls[0]?.[0]?.where;
      expect(whereClause?.OR).not.toEqual(
        expect.arrayContaining([expect.objectContaining({ contactEmailBidx: expect.anything() })]),
      );
      expect(whereClause?.OR).not.toEqual(
        expect.arrayContaining([expect.objectContaining({ contactPhoneBidx: expect.anything() })]),
      );
    });

    it('silently drops submission matching blocklisted email, phone, or IP hash', async () => {
      // Mock blocklist match
      tenantDb.runPlatform.mockImplementationOnce(async (_meta: any, callback: any) => {
        const txMock = {
          tenantApplicationBlocklist: {
            findFirst: vi.fn().mockResolvedValue({ id: 'block-1', type: 'IP_HASH' }),
          },
          tenantApplication: { findFirst: vi.fn() },
          $queryRaw: vi.fn(),
        };
        return callback(txMock);
      });

      const result = await service.submitApplication(validApplicationInput, '198.51.100.99');

      expect(result.success).toBe(true);
      expect(result.message).toBe(TENANT_APPLICATION_CONSTANTS.GENERIC_SUCCESS_MESSAGE);
      expect(auditService.record).not.toHaveBeenCalled();
    });
  });

  describe('3. Public Plans Single Source of Truth', () => {
    it('retrieves active subscription plans directly from SubscriptionsPublicService', async () => {
      const plans = await service.getPublicPlans();
      expect(plans).toHaveLength(2);
      expect(plans[0]?.code).toBe('BASIC');
      expect(plans[0]?.notes?.sms).toBeDefined();
      expect(plans[0]?.notes?.hardware).toBeDefined();
    });
  });

  describe('4. Platform Authorization & Permissions Guard', () => {
    it('allows SUPER_ADMIN role unconditionally', () => {
      const context: any = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { role: 'SUPER_ADMIN' },
            method: 'PATCH',
          }),
        }),
      };
      expect(guard.canActivate(context)).toBe(true);
    });

    it('allows operator with platform.applications.manage permission on write actions', () => {
      const context: any = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { role: 'OPERATOR', permissions: [APPLICATION_PERMISSIONS.MANAGE] },
            method: 'PATCH',
          }),
        }),
      };
      expect(guard.canActivate(context)).toBe(true);
    });

    it('allows operator with platform.applications.read permission on GET actions', () => {
      const context: any = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { role: 'OPERATOR', permissions: [APPLICATION_PERMISSIONS.READ] },
            method: 'GET',
          }),
        }),
      };
      expect(guard.canActivate(context)).toBe(true);
    });

    it('denies operator with only platform.applications.read permission on PATCH action', () => {
      const context: any = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { role: 'OPERATOR', permissions: [APPLICATION_PERMISSIONS.READ] },
            method: 'PATCH',
          }),
        }),
      };
      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('denies unauthenticated request', () => {
      const context: any = {
        switchToHttp: () => ({
          getRequest: () => ({}),
        }),
      };
      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });
  });

  describe('5. Platform Application Review & Lifecycle', () => {
    const actorId = 'super-admin-uuid-1';

    it('lists applications with pagination and filters', async () => {
      const query = { page: 1, limit: 10, status: 'PENDING' as const };
      const result = await service.listApplications(actorId, query);

      expect(result.items).toBeDefined();
      expect(result.pagination.page).toBe(1);
    });

    it('retrieves single application details and decrypts contact PII for operator review', async () => {
      const encryptedPhone = fieldEncryption.encryptField('01712345678');
      const encryptedEmail = fieldEncryption.encryptField('principal@dhanmondischool.edu.bd');

      tenantDb.runPlatform.mockImplementationOnce(async (_meta: any, callback: any) => {
        const txMock = {
          tenantApplication: {
            findUnique: vi.fn().mockResolvedValue({
              id: 'app-1',
              nameEn: 'Dhanmondi Model School',
              contactPhoneEncrypted: encryptedPhone,
              contactEmailEncrypted: encryptedEmail,
              notes: [],
            }),
          },
        };
        return callback(txMock);
      });

      const app = await service.getApplicationById(actorId, 'app-1');

      expect(app.nameEn).toBe('Dhanmondi Model School');
      expect(app.contactPhone).toBe('01712345678');
      expect(app.contactEmail).toBe('principal@dhanmondischool.edu.bd');
      expect(app.contactPhoneEncrypted).toBeUndefined(); // Scrubbed
    });

    it('throws NotFoundException if application does not exist', async () => {
      await expect(service.getApplicationById(actorId, 'missing-app')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('adds internal review note and audits action', async () => {
      tenantDb.runPlatform.mockImplementationOnce(async (_meta: any, callback: any) => {
        const txMock = {
          tenantApplication: {
            findUnique: vi.fn().mockResolvedValue({ id: 'app-1' }),
          },
          tenantApplicationNote: {
            create: vi.fn().mockResolvedValue({
              id: 'note-1',
              content: 'Contacted principal via phone. Follow-up scheduled.',
            }),
          },
        };
        return callback(txMock);
      });

      const note = await service.addNote(actorId, 'Super Admin', 'app-1', {
        content: 'Contacted principal via phone. Follow-up scheduled.',
      });

      expect(note.id).toBe('note-1');
      expect(auditService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          action: APPLICATION_AUDIT_ACTIONS.NOTE_ADDED,
        }),
      );
    });

    it('requires a reason when rejecting an application', async () => {
      tenantDb.runPlatform.mockImplementationOnce(async (_meta: any, callback: any) => {
        const txMock = {
          tenantApplication: {
            findUnique: vi.fn().mockResolvedValue({ id: 'app-1', status: 'PENDING' }),
          },
        };
        return callback(txMock);
      });

      await expect(
        service.updateStatus(actorId, 'app-1', {
          status: 'REJECTED',
          rejectionReason: '', // Empty
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('updates status to REJECTED with valid reason and audits', async () => {
      tenantDb.runPlatform.mockImplementationOnce(async (_meta: any, callback: any) => {
        const txMock = {
          tenantApplication: {
            findUnique: vi.fn().mockResolvedValue({ id: 'app-1', status: 'PENDING' }),
            update: vi.fn().mockResolvedValue({
              id: 'app-1',
              status: 'REJECTED',
              rejectionReason: 'Not an educational institution.',
            }),
          },
        };
        return callback(txMock);
      });

      const result = await service.updateStatus(actorId, 'app-1', {
        status: 'REJECTED',
        rejectionReason: 'Not an educational institution.',
      });

      expect(result.application.status).toBe('REJECTED');
      expect(auditService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          action: APPLICATION_AUDIT_ACTIONS.STATUS_UPDATED,
        }),
      );
    });

    it('approving triggers Onboarding provisioning flow in trial state and links tenantId', async () => {
      const encryptedPhone = fieldEncryption.encryptField('01712345678');
      const encryptedEmail = fieldEncryption.encryptField('principal@dhanmondischool.edu.bd');

      tenantDb.runPlatform.mockImplementationOnce(async (_meta: any, callback: any) => {
        const txMock = {
          tenantApplication: {
            findUnique: vi.fn().mockResolvedValue({
              id: 'app-1',
              status: 'PENDING',
              nameEn: 'Dhanmondi Model School',
              nameBn: 'ধানমন্ডি মডেল স্কুল',
              institutionType: 'SCHOOL',
              preferredPlan: 'STANDARD',
              contactName: 'Md. Abdul Karim',
              contactPhoneEncrypted: encryptedPhone,
              contactEmailEncrypted: encryptedEmail,
            }),
            update: vi.fn().mockImplementation(({ data }) => ({
              id: 'app-1',
              ...data,
            })),
          },
        };
        return callback(txMock);
      });

      const result = await service.updateStatus(actorId, 'app-1', {
        status: 'APPROVED',
      });

      expect(result.application.status).toBe('APPROVED');
      expect(result.application.tenantId).toBe('99999999-9999-4999-8999-999999999999');

      // Verify onboarding provisioning was triggered with trial subscription and principal info
      expect(onboardingPublicApi.provisionTenant).toHaveBeenCalledWith(
        actorId,
        expect.objectContaining({
          name: 'Dhanmondi Model School',
          contactEmail: 'principal@dhanmondischool.edu.bd',
          principalEmail: 'principal@dhanmondischool.edu.bd',
          isDemo: false,
        }),
      );

      // Verify audit
      expect(auditService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          action: APPLICATION_AUDIT_ACTIONS.STATUS_UPDATED,
        }),
      );
    });

    it('blocks approving an application that was already approved', async () => {
      tenantDb.runPlatform.mockImplementationOnce(async (_meta: any, callback: any) => {
        const txMock = {
          tenantApplication: {
            findUnique: vi.fn().mockResolvedValue({ id: 'app-1', status: 'APPROVED' }),
          },
        };
        return callback(txMock);
      });

      await expect(
        service.updateStatus(actorId, 'app-1', {
          status: 'APPROVED',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('supports bulk marking applications as spam', async () => {
      const result = await service.bulkMarkSpam(actorId, {
        applicationIds: [
          '00000000-0000-0000-0000-000000000001',
          '00000000-0000-0000-0000-000000000002',
        ],
        reason: 'Automated spam bot pattern',
      });

      expect(result.affectedCount).toBe(2);
      expect(auditService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          action: APPLICATION_AUDIT_ACTIONS.BULK_SPAM,
        }),
      );
    });
  });

  describe('6. Blocklist Management', () => {
    const actorId = 'super-admin-uuid-1';

    it('adds email, phone, and IP entries to the blocklist with blind index / SHA256 hashing', async () => {
      const emailEntry = await service.addToBlocklist(actorId, {
        type: 'EMAIL_HASH',
        value: 'spammer@malicious.com',
        reason: 'Spam submissions',
      });

      expect(emailEntry.id).toBe('blocklist-1');
      expect(auditService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          action: APPLICATION_AUDIT_ACTIONS.BLOCKLIST_ADDED,
        }),
      );

      const ipEntry = await service.addToBlocklist(actorId, {
        type: 'IP_HASH',
        value: '203.0.113.50',
        reason: 'Malicious crawler',
      });

      expect(ipEntry.id).toBe('blocklist-1');
    });

    it('removes an entry from the blocklist and audits', async () => {
      const result = await service.removeFromBlocklist(actorId, 'blocklist-1');
      expect(result.success).toBe(true);
      expect(auditService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          action: APPLICATION_AUDIT_ACTIONS.BLOCKLIST_REMOVED,
        }),
      );
    });
  });

  describe('7. Data Retention & Anonymization', () => {
    it('anonymizes rejected and spam applications older than retention threshold', async () => {
      tenantDb.runPlatform.mockImplementationOnce(async (_meta: any, callback: any) => {
        const txMock = {
          tenantApplication: {
            findMany: vi.fn().mockResolvedValue([{ id: 'expired-rejected-app-1' }]),
            updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          },
          tenantApplicationNote: {
            deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
          },
        };
        return callback(txMock);
      });

      const result = await retentionService.anonymizeExpiredApplications(30);

      expect(result.anonymizedCount).toBe(1);
      expect(auditService.record).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          action: APPLICATION_AUDIT_ACTIONS.ANONYMIZED,
        }),
      );
    });

    it('returns zero when no expired rejected/spam applications exist', async () => {
      tenantDb.runPlatform.mockImplementationOnce(async (_meta: any, callback: any) => {
        const txMock = {
          tenantApplication: {
            findMany: vi.fn().mockResolvedValue([]),
          },
        };
        return callback(txMock);
      });

      const result = await retentionService.anonymizeExpiredApplications(30);
      expect(result.anonymizedCount).toBe(0);
    });
  });
});
