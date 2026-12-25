import crypto from 'node:crypto';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { HttpException, UnauthorizedException } from '@nestjs/common';
import { calculateSmsSegments, estimateSmsCost, isPureGsm7 } from '../utils/sms-segment.util.js';
import { validateAndNormalizePhone } from '../utils/phone-validator.util.js';
import { NotificationTemplateService } from '../services/notification-template.service.js';
import {
  InsufficientWalletBalanceException,
  SmsWalletService,
} from '../services/sms-wallet.service.js';
import { NotificationAbuseService } from '../services/notification-abuse.service.js';
import { NotificationsService } from '../services/notifications.service.js';
import { NotificationsController } from '../controllers/notifications.controller.js';
import { optOutSchema } from '../dto/notification.dto.js';
import { FakeSmsProvider } from '../providers/fake-sms.provider.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

describe('Notifications Module Security, Wallet & Segment Test Suite', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const TENANT_B = '22222222-2222-2222-2222-222222222222';

  const PRINCIPAL_ADMIN: AuthenticatedPrincipal = {
    userId: 'usr_admin_1',
    tenantId: TENANT_A,
    role: 'SUPER_ADMIN',
  };

  // Mock Field Encryption Service
  const mockFieldEncryption = {
    blindIndex: vi.fn(
      (val: string) =>
        `bidx_${crypto.createHash('sha256').update(val).digest('hex').substring(0, 16)}`,
    ),
    decryptField: vi.fn((val: string) => val),
    encryptField: vi.fn((val: string) => `enc_${val}`),
    maskField: vi.fn((val: string) => val),
  } as any;

  // Mock Audit Service
  const mockAuditService = {
    record: vi.fn().mockResolvedValue({ id: 'audit_1' }),
  } as any;

  // Mock Redis Service (returns null client to test robust in-memory fallbacks)
  const mockRedisService = {
    getClient: vi.fn().mockReturnValue(null),
  } as any;

  // ============================================================================
  // 1. Bangla & Unicode SMS Segment Calculation (GSM-7 vs UCS-2)
  // ============================================================================
  describe('1. Bangla & Unicode SMS Segment Calculation', () => {
    it('accurately identifies pure GSM-7 text vs Bangla/Unicode text', () => {
      expect(isPureGsm7('Hello world, your exam is tomorrow.')).toBe(true);
      expect(isPureGsm7('আপনার সন্তান আজ স্কুলে অনুপস্থিত।')).toBe(false);
      expect(isPureGsm7('Fee: 500 BDT ৳')).toBe(false); // ৳ is Unicode
    });

    it('calculates single and multipart GSM-7 segments (160 / 153 rules)', () => {
      // Single GSM-7 message (<= 160 characters)
      const shortEnglish = 'A'.repeat(160);
      const res1 = calculateSmsSegments(shortEnglish);
      expect(res1.encoding).toBe('GSM7');
      expect(res1.characterCount).toBe(160);
      expect(res1.segmentCount).toBe(1);
      expect(res1.charsRemainingInCurrentSegment).toBe(0);

      // Multipart GSM-7 message (161 characters -> ceil(161/153) = 2 segments)
      const multiEnglish = 'A'.repeat(161);
      const res2 = calculateSmsSegments(multiEnglish);
      expect(res2.encoding).toBe('GSM7');
      expect(res2.characterCount).toBe(161);
      expect(res2.segmentCount).toBe(2);
      expect(res2.maxCharactersPerSegment).toBe(153);
      expect(res2.charsRemainingInCurrentSegment).toBe(153 * 2 - 161);
    });

    it('calculates single and multipart Bangla/UCS-2 segments (70 / 67 rules)', () => {
      // Single Bangla message (<= 70 characters)
      const shortBangla = 'বিদ্যালয় ফি পরিশোধের জন্য ধন্যবাদ।'; // 35 chars
      const res1 = calculateSmsSegments(shortBangla);
      expect(res1.encoding).toBe('UCS2');
      expect(res1.characterCount).toBe(shortBangla.length);
      expect(res1.segmentCount).toBe(1);
      expect(res1.maxCharactersPerSegment).toBe(70);

      // Boundary 70 chars Bangla -> exactly 1 segment
      const exact70Bangla = 'ক'.repeat(70);
      const res2 = calculateSmsSegments(exact70Bangla);
      expect(res2.segmentCount).toBe(1);

      // Multipart Bangla message (71 chars -> ceil(71 / 67) = 2 segments)
      const multi71Bangla = 'ক'.repeat(71);
      const res3 = calculateSmsSegments(multi71Bangla);
      expect(res3.encoding).toBe('UCS2');
      expect(res3.segmentCount).toBe(2);
      expect(res3.maxCharactersPerSegment).toBe(67);
      expect(res3.charsRemainingInCurrentSegment).toBe(67 * 2 - 71);

      // 3 segments Bangla (135 chars -> ceil(135 / 67) = 3 segments)
      const multi135Bangla = 'খ'.repeat(135);
      const res4 = calculateSmsSegments(multi135Bangla);
      expect(res4.segmentCount).toBe(3);
    });

    it('estimates cost in integer poisha correctly for masking vs non-masking', () => {
      const banglaText = 'ক'.repeat(75); // 2 segments
      const maskingEstimate = estimateSmsCost(banglaText, true, {
        maskingPoisha: 50,
        nonMaskingPoisha: 25,
      });
      expect(maskingEstimate.segmentCount).toBe(2);
      expect(maskingEstimate.costPerSegmentPoisha).toBe(50);
      expect(maskingEstimate.totalCostPoisha).toBe(100);

      const nonMaskingEstimate = estimateSmsCost(banglaText, false, {
        maskingPoisha: 50,
        nonMaskingPoisha: 25,
      });
      expect(nonMaskingEstimate.segmentCount).toBe(2);
      expect(nonMaskingEstimate.costPerSegmentPoisha).toBe(25);
      expect(nonMaskingEstimate.totalCostPoisha).toBe(50);
    });

    it('uses SMS_MASKING_RATE_POISHA and SMS_NON_MASKING_RATE_POISHA from ConfigService in NotificationsService', async () => {
      const { NotificationsService } = await import('../services/notifications.service.js');
      const mockConfig = {
        get: (key: string) => {
          if (key === 'smsMaskingRatePoisha') return 65;
          if (key === 'smsNonMaskingRatePoisha') return 35;
          return undefined;
        },
      };

      const svc = new NotificationsService(
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        mockConfig as never,
      );

      expect(svc.estimateSmsCost('Hello OTP 123456', true)).toMatchObject({
        segmentCount: 1,
        costPerSegmentPoisha: 65,
        totalCostPoisha: 65,
      });
      expect(svc.estimateSmsCost('Hello OTP 123456', false)).toMatchObject({
        segmentCount: 1,
        costPerSegmentPoisha: 35,
        totalCostPoisha: 35,
      });
    });
  });

  // ============================================================================
  // 2. Phone Number Validation & Abuse Protection
  // ============================================================================
  describe('2. Phone Number Normalization & Validation', () => {
    it('normalizes valid Bangladeshi mobile numbers to E.164 (+8801XXXXXXXXX)', () => {
      const validNumbers = [
        '01712345678',
        '+8801812345678',
        '8801912345678',
        '01312-345678',
        '+88 015 1234 5678',
      ];

      for (const num of validNumbers) {
        const res = validateAndNormalizePhone(num);
        expect(res.isValid).toBe(true);
        expect(res.isBangladeshi).toBe(true);
        expect(res.normalized.startsWith('+8801')).toBe(true);
        expect(res.normalized.length).toBe(14); // +8801XXXXXXXXX
      }
    });

    it('blocks emergency numbers and premium shortcodes', () => {
      const blocked = ['999', '333', '16216', '16345', '106'];
      for (const b of blocked) {
        const res = validateAndNormalizePhone(b);
        expect(res.isValid).toBe(false);
        expect(res.error).toMatch(/blocked shortcode/i);
      }
    });

    it('blocks foreign numbers by default unless international is explicitly allowed', () => {
      const usNumber = '+14155552671';
      const resBlocked = validateAndNormalizePhone(usNumber, { allowInternational: false });
      expect(resBlocked.isValid).toBe(false);
      expect(resBlocked.error).toMatch(/International SMS dispatch is not enabled/i);

      const resAllowed = validateAndNormalizePhone(usNumber, { allowInternational: true });
      expect(resAllowed.isValid).toBe(true);
      expect(resAllowed.normalized).toBe('+14155552671');
    });

    it('rejects unallocated or invalid mobile numbers', () => {
      const invalid = ['01012345678', '01112345678', '01212345678', 'abcd', '017123'];
      for (const inv of invalid) {
        const res = validateAndNormalizePhone(inv);
        expect(res.isValid).toBe(false);
      }
    });
  });

  // ============================================================================
  // 3. Prepaid Wallet: Atomic Concurrency & Negative Balance Prevention
  // ============================================================================
  describe('3. Prepaid SMS Wallet & Atomic Race Condition Test', () => {
    let memoryWallets: Map<string, { balance: bigint }>;
    let memoryLedger: Array<any>;

    beforeEach(() => {
      memoryWallets = new Map();
      memoryLedger = [];
    });

    const createMockTenantDb = () => ({
      run: vi.fn().mockImplementation(async (tenantId: string, callback: any) => {
        const mockTx = {
          smsWallet: {
            findUnique: vi.fn().mockImplementation(async ({ where: _where }: any) => {
              const current = memoryWallets.get(tenantId);
              if (!current) return null;
              return {
                id: `wallet_${tenantId}`,
                tenantId,
                balance: current.balance,
                currency: 'BDT',
                lowBalanceThreshold: 1000n,
                isAutoTopupEnabled: false,
              };
            }),
            findUniqueOrThrow: vi.fn().mockImplementation(async ({ where: _where }: any) => {
              const current = memoryWallets.get(tenantId)!;
              return {
                id: `wallet_${tenantId}`,
                tenantId,
                balance: current.balance,
                currency: 'BDT',
                lowBalanceThreshold: 1000n,
                isAutoTopupEnabled: false,
              };
            }),
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              memoryWallets.set(tenantId, { balance: data.balance });
              return { id: `wallet_${tenantId}`, ...data };
            }),
            update: vi.fn().mockImplementation(async ({ where: _where, data }: any) => {
              const current = memoryWallets.get(tenantId)!;
              if (data.balance?.increment) {
                current.balance += data.balance.increment;
              }
              if (data.balance?.decrement) {
                current.balance -= data.balance.decrement;
              }
              return {
                id: `wallet_${tenantId}`,
                tenantId,
                balance: current.balance,
                currency: 'BDT',
              };
            }),
            updateMany: vi.fn().mockImplementation(async ({ where, data }: any) => {
              const current = memoryWallets.get(tenantId);
              if (!current) return { count: 0 };
              const required = where.balance.gte as bigint;
              if (current.balance < required) {
                return { count: 0 }; // Cannot deduct!
              }
              current.balance -= data.balance.decrement as bigint;
              return { count: 1 };
            }),
          },
          smsWalletLedger: {
            findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
              return (
                memoryLedger.find(
                  (l) => l.tenantId === tenantId && l.idempotencyKey === where.idempotencyKey,
                ) ?? null
              );
            }),
            create: vi.fn().mockImplementation(async ({ data }: any) => {
              const entry = { id: `led_${memoryLedger.length + 1}`, ...data };
              memoryLedger.push(entry);
              return entry;
            }),
          },
        };
        return callback(mockTx);
      }),
    });

    it('concurrent sends never overdraw the wallet (race test)', async () => {
      const mockTenantDb = createMockTenantDb();
      const walletService = new SmsWalletService(mockTenantDb as any, mockAuditService);

      // Start with exactly 100 poisha in wallet
      memoryWallets.set(TENANT_A, { balance: 100n });

      // Fire 10 concurrent deduction attempts of 50 poisha each (total attempted: 500 poisha)
      const deductionPromises = Array.from({ length: 10 }, (_, i) =>
        walletService
          .deductCredit(TENANT_A, 50, {
            idempotencyKey: `race_key_${i}`,
            description: `Deduction attempt ${i}`,
          })
          .then(() => ({ success: true, index: i }))
          .catch((err) => ({ success: false, error: err.message, index: i })),
      );

      const results = await Promise.all(deductionPromises);

      const successful = results.filter((r) => r.success);
      const failed = results.filter((r) => !r.success);

      // Exactly 2 attempts must succeed (2 * 50 = 100 poisha)
      expect(successful).toHaveLength(2);
      // Exactly 8 attempts must fail with Insufficient Balance
      expect(failed).toHaveLength(8);

      // Final balance MUST be exactly 0 (NEVER negative!)
      const finalWallet = memoryWallets.get(TENANT_A);
      expect(finalWallet?.balance).toBe(0n);
    });

    it('retry does not double charge (idempotency key protection)', async () => {
      const mockTenantDb = createMockTenantDb();
      const walletService = new SmsWalletService(mockTenantDb as any, mockAuditService);

      memoryWallets.set(TENANT_A, { balance: 200n });

      // First call debits 50 poisha
      const res1 = await walletService.deductCredit(TENANT_A, 50, {
        idempotencyKey: 'idemp_unique_123',
        description: 'First attempt',
      });
      expect(res1.alreadyDebited).toBe(false);
      expect(res1.balanceAfterPoisha).toBe(150);
      expect(memoryWallets.get(TENANT_A)?.balance).toBe(150n);

      // Second call with same idempotencyKey must NOT debit again
      const res2 = await walletService.deductCredit(TENANT_A, 50, {
        idempotencyKey: 'idemp_unique_123',
        description: 'Retry attempt',
      });
      expect(res2.alreadyDebited).toBe(true);
      expect(res2.balanceAfterPoisha).toBe(150);
      // Balance remains 150n (NOT 100n)
      expect(memoryWallets.get(TENANT_A)?.balance).toBe(150n);
      // Exactly 1 ledger entry created
      expect(memoryLedger.filter((l) => l.idempotencyKey === 'idemp_unique_123')).toHaveLength(1);
    });

    it('cross-tenant wallet isolation: Tenant A cannot access or spend Tenant B wallet', async () => {
      const mockTenantDb = createMockTenantDb();
      const walletService = new SmsWalletService(mockTenantDb as any, mockAuditService);

      // Tenant A has 500 poisha, Tenant B has 0 poisha
      memoryWallets.set(TENANT_A, { balance: 500n });
      memoryWallets.set(TENANT_B, { balance: 0n });

      // Tenant B attempts to spend 50 poisha -> fails with Insufficient Balance
      await expect(
        walletService.deductCredit(TENANT_B, 50, {
          idempotencyKey: 'tenant_b_attempt',
          description: 'Tenant B spend',
        }),
      ).rejects.toThrow(InsufficientWalletBalanceException);

      // Tenant A balance remains completely untouched
      expect(memoryWallets.get(TENANT_A)?.balance).toBe(500n);
    });
  });

  // ============================================================================
  // 4. Template Engine & Variable Injection Prevention
  // ============================================================================
  describe('4. Template Whitelisting & Variable Injection Defense', () => {
    it('safely interpolates whitelisted variables in Bangla template', () => {
      const templateService = new NotificationTemplateService({} as any, mockAuditService);

      const template = {
        code: 'FEE_REMINDER',
        language: 'bn',
        version: 1,
        allowedVariables: ['studentName', 'amount', 'dueDate'],
        body: 'প্রিয় অভিভাবক, {{studentName}}-এর বকেয়া ফি {{amount}} টাকা। শেষ তারিখ: {{dueDate}}।',
        title: null,
      };

      const rendered = templateService.renderTemplate(template, {
        studentName: 'রাকিব হাসান',
        amount: 1500,
        dueDate: '২০২৬-০৩-১৫',
      });

      expect(rendered.body).toBe(
        'প্রিয় অভিভাবক, রাকিব হাসান-এর বকেয়া ফি 1500 টাকা। শেষ তারিখ: ২০২৬-০৩-১৫।',
      );
    });

    it('rejects unwhitelisted variable injection attacks', () => {
      const templateService = new NotificationTemplateService({} as any, mockAuditService);

      const template = {
        code: 'ADMISSION_INFO',
        language: 'bn',
        version: 1,
        allowedVariables: ['applicantName'],
        body: 'আবেদনকারী: {{applicantName}}',
        title: null,
      };

      // Attacker attempts to pass malicious unwhitelisted variable
      expect(() =>
        templateService.renderTemplate(template, {
          applicantName: 'জামাল',
          maliciousPayload: '<script>alert(1)</script>',
        }),
      ).toThrowError(/Security violation: Variable 'maliciousPayload' is not allowed/i);
    });

    it('rejects prototype pollution variables (__proto__, constructor)', () => {
      const templateService = new NotificationTemplateService({} as any, mockAuditService);

      const template = {
        code: 'TEST',
        language: 'en',
        version: 1,
        allowedVariables: ['name'],
        body: 'Hello {{name}}',
        title: null,
      };

      expect(() =>
        templateService.renderTemplate(
          template,
          JSON.parse('{"__proto__": {"isAdmin": true}, "name": "User"}'),
        ),
      ).toThrowError(/Prohibited variable name/i);

      expect(() =>
        templateService.renderTemplate(template, {
          name: 'User',
          constructor: 'attacker' as any,
        }),
      ).toThrowError(/Prohibited variable name/i);
    });
  });

  // ============================================================================
  // 5. Opt-Out List Suppression
  // ============================================================================
  describe('5. Opt-Out Suppression List', () => {
    it('honors opt-out list and suppresses SMS dispatch without charging wallet', async () => {
      const mockTx = {
        notificationOptOut: {
          findFirst: vi.fn().mockResolvedValue({ id: 'opt_1', recipient: '+8801711223344' }),
        },
        notificationLog: {
          findFirst: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockImplementation(async ({ data }) => ({
            id: 'log_opted_out',
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
          })),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_t, cb) => cb(mockTx)),
      } as any;

      const mockQueue = { enqueueDispatch: vi.fn() } as any;
      const mockWallet = {
        getOrCreateWallet: vi.fn().mockResolvedValue({ balancePoisha: 1000 }),
      } as any;

      const abuseService = new NotificationAbuseService(
        mockTenantDb,
        mockFieldEncryption,
        mockRedisService,
      );
      const notificationsService = new NotificationsService(
        mockTenantDb,
        mockAuditService,
        mockFieldEncryption,
        mockWallet,
        {} as any,
        abuseService,
        mockQueue,
        new FakeSmsProvider(),
      );

      const result = await notificationsService.sendSms(
        TENANT_A,
        {
          recipient: '01711223344',
          message: 'Important school update',
        },
        PRINCIPAL_ADMIN,
      );

      expect(result.status).toBe('CANCELLED');
      expect(result.costPoisha).toBe(0);
      // Queue MUST NOT be called for opted-out recipient
      expect(mockQueue.enqueueDispatch).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // 6. Abuse Protection & Rate Limiting
  // ============================================================================
  describe('6. Abuse Protection & Anti SMS-Pumping Limits', () => {
    it('triggers OTP rate limit after 3 attempts within window', async () => {
      const mockTenantDb = {
        run: vi
          .fn()
          .mockImplementation((_t, cb) =>
            cb({ notificationOptOut: { findFirst: vi.fn().mockResolvedValue(null) } }),
          ),
      } as any;

      const abuseService = new NotificationAbuseService(
        mockTenantDb,
        mockFieldEncryption,
        mockRedisService,
      );
      const phone = '+8801799887766';

      // 3 successful OTP attempts
      await abuseService.assertRateLimits(TENANT_A, phone, { isOtp: true });
      await abuseService.assertRateLimits(TENANT_A, phone, { isOtp: true });
      await abuseService.assertRateLimits(TENANT_A, phone, { isOtp: true });

      // 4th OTP attempt MUST throw TooManyRequests
      await expect(
        abuseService.assertRateLimits(TENANT_A, phone, { isOtp: true }),
      ).rejects.toThrowError(HttpException);
    });

    it('triggers recipient rate limit after 10 messages within window', async () => {
      const mockTenantDb = {
        run: vi
          .fn()
          .mockImplementation((_t, cb) =>
            cb({ notificationOptOut: { findFirst: vi.fn().mockResolvedValue(null) } }),
          ),
      } as any;

      const abuseService = new NotificationAbuseService(
        mockTenantDb,
        mockFieldEncryption,
        mockRedisService,
      );
      const phone = '+8801755443322';

      for (let i = 0; i < 10; i++) {
        await abuseService.assertRateLimits(TENANT_A, phone, { isOtp: false });
      }

      await expect(
        abuseService.assertRateLimits(TENANT_A, phone, { isOtp: false }),
      ).rejects.toThrowError(HttpException);
    });

    it('protects recipient PII by hashing phone number into blind index in Redis rate limit keys (Finding 8)', async () => {
      const incrCalls: string[] = [];
      const mockActiveRedis = {
        status: 'ready',
        incr: vi.fn().mockImplementation(async (key: string) => {
          incrCalls.push(key);
          return 1;
        }),
        pexpire: vi.fn().mockResolvedValue(1),
      };

      const mockActiveRedisService = {
        getClient: vi.fn().mockReturnValue(mockActiveRedis),
      } as any;

      const mockTenantDb = {
        run: vi
          .fn()
          .mockImplementation((_t, cb) =>
            cb({ notificationOptOut: { findFirst: vi.fn().mockResolvedValue(null) } }),
          ),
      } as any;

      const abuseService = new NotificationAbuseService(
        mockTenantDb,
        mockFieldEncryption,
        mockActiveRedisService,
      );

      const rawPhone = '+8801712345678';
      await abuseService.assertRateLimits(TENANT_A, rawPhone, { isOtp: true });

      // Verify that raw phone number is NEVER in the Redis keys
      expect(incrCalls.length).toBeGreaterThan(0);
      for (const callKey of incrCalls) {
        expect(callKey).not.toContain(rawPhone);
        expect(callKey).not.toContain('01712345678');
      }

      // Verify key structure uses blind index
      const expectedBidx = mockFieldEncryption.blindIndex(rawPhone, 'phone');
      expect(incrCalls.some((k) => k.includes(expectedBidx))).toBe(true);
    });
  });

  // ============================================================================
  // 7. Delivery Callbacks & Signature Verification
  // ============================================================================
  describe('7. Delivery Callback Signature Verification', () => {
    it('rejects forged or unsigned delivery status callback with 401 Unauthorized', async () => {
      const fakeSms = new FakeSmsProvider();
      const notificationsService = new NotificationsService(
        {} as any,
        mockAuditService,
        mockFieldEncryption,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
        fakeSms,
      );

      const payload = { messageId: 'fake_msg_123', status: 'DELIVERED' };

      // Missing signature
      await expect(notificationsService.handleDeliveryCallback(payload, undefined)).rejects.toThrow(
        UnauthorizedException,
      );

      // Forged signature
      await expect(
        notificationsService.handleDeliveryCallback(payload, 'deadbeef1234567890'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('accepts legitimate delivery callback signed with secret HMAC', async () => {
      const fakeSms = new FakeSmsProvider();
      const secret = 'fake-webhook-signing-secret-key-32chars';
      const payload = { messageId: 'fake_msg_123', status: 'DELIVERED' };
      const validSig = crypto
        .createHmac('sha256', secret)
        .update(JSON.stringify(payload))
        .digest('hex');

      expect(fakeSms.verifyDeliverySignature(payload, validSig)).toBe(true);

      const report = fakeSms.parseDeliveryReport(payload);
      expect(report.providerMessageId).toBe('fake_msg_123');
      expect(report.status).toBe('DELIVERED');
    });
  });

  describe('7. Opt-Out Strict Validation & Query Bounds', () => {
    it('rejects unknown fields (.strict()) and invalid recipients in optOutSchema', () => {
      expect(() =>
        optOutSchema.parse({ recipient: '01712345678', tenantId: 'evil-tenant' }),
      ).toThrow();
      expect(() => optOutSchema.parse({ recipient: '123' })).toThrow();
      expect(optOutSchema.parse({ recipient: ' 01712345678 ', reason: 'Requested stop' })).toEqual({
        recipient: '01712345678',
        reason: 'Requested stop',
      });
    });

    it('clamps non-numeric or negative pagination query params and validates opt-out in controller', async () => {
      const mockNotifSvc = { listDeliveryLogs: vi.fn().mockResolvedValue([]) };
      const mockWalletSvc = { getLedgerHistory: vi.fn().mockResolvedValue({ data: [], total: 0 }) };
      const mockAbuseSvc = { addOptOut: vi.fn().mockResolvedValue(undefined) };
      const controller = new NotificationsController(
        mockNotifSvc as any,
        mockWalletSvc as any,
        {} as any,
        mockAbuseSvc as any,
        {} as any,
      );
      const req = { user: { tenantId: TENANT_A, userId: 'usr-admin-1', role: 'ADMIN' } } as any;

      await controller.listLogs(req, 'not-a-number');
      expect(mockNotifSvc.listDeliveryLogs).toHaveBeenCalledWith(TENANT_A, 50);

      await controller.getWalletLedger(req, '-5', 'abc');
      expect(mockWalletSvc.getLedgerHistory).toHaveBeenCalledWith(TENANT_A, {
        page: 1,
        limit: 20,
      });

      await expect(
        controller.addOptOut(req, { recipient: '01712345678', extraField: 'injected' }),
      ).rejects.toThrow();
      expect(mockAbuseSvc.addOptOut).not.toHaveBeenCalled();

      await controller.addOptOut(req, { recipient: '01712345678', reason: 'Guardian request' });
      expect(mockAbuseSvc.addOptOut).toHaveBeenCalledWith(
        TENANT_A,
        '01712345678',
        'SMS',
        'Guardian request',
      );
    });
  });
});
