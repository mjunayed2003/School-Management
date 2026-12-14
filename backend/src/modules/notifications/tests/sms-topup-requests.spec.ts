import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { NotificationsController } from '../controllers/notifications.controller.js';
import { PlatformSmsTopupController } from '../controllers/platform-sms-topup.controller.js';
import {
  approveSmsTopupRequestSchema,
  createSmsTopupRequestSchema,
  rejectSmsTopupRequestSchema,
} from '../dto/notification.dto.js';
import { SmsTopupRequestService } from '../services/sms-topup-request.service.js';

describe('Manual SMS Top-up Request & Super Admin Approval Suite', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const TENANT_B = '22222222-2222-2222-2222-222222222222';
  const REQUEST_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const SUPER_ADMIN_ID = '99999999-9999-4999-8999-999999999999';

  const TENANT_ADMIN: AuthenticatedPrincipal = {
    userId: '33333333-3333-4333-8333-333333333333',
    tenantId: TENANT_A,
    role: 'ADMIN',
    userType: 'tenant_user',
  };

  const SUPER_ADMIN: AuthenticatedPrincipal = {
    userId: SUPER_ADMIN_ID,
    tenantId: '00000000-0000-0000-0000-000000000000',
    role: 'SUPER_ADMIN',
    userType: 'super_admin',
    mfaVerified: true,
  };

  let mockTx: any;
  let mockTenantDb: any;
  let mockWalletService: any;
  let mockAuditService: any;
  let mockFieldEncryption: any;
  let mockStorageService: any;
  let service: SmsTopupRequestService;

  beforeEach(() => {
    mockTx = {
      smsTopupRequest: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        findUniqueOrThrow: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        aggregate: vi.fn(),
        create: vi.fn(),
        updateMany: vi.fn(),
      },
    };

    mockTenantDb = {
      run: vi.fn(async (_ctx: unknown, fn: (tx: unknown) => Promise<unknown>) => fn(mockTx)),
      runPlatform: vi.fn(async (_ctx: unknown, fn: (tx: unknown) => Promise<unknown>) =>
        fn(mockTx),
      ),
    };

    mockWalletService = {
      topupWallet: vi.fn().mockResolvedValue({
        walletId: 'wallet-1',
        tenantId: TENANT_A,
        balancePoisha: 150000,
        currency: 'BDT',
        lowBalanceThresholdPoisha: 1000,
        isAutoTopupEnabled: false,
      }),
    };

    mockAuditService = {
      record: vi.fn().mockResolvedValue({ id: 'audit-1' }),
    };

    mockFieldEncryption = {
      encryptField: vi.fn((plain: string) => `enc_v1_${plain}`),
      decryptField: vi.fn((enc: string) => enc.replace(/^enc_v1_/, '')),
      maskField: vi.fn((plain: string) =>
        plain.length >= 7 ? `${plain.slice(0, 3)}****${plain.slice(-4)}` : '****',
      ),
    };

    mockStorageService = {
      upload: vi.fn().mockResolvedValue({
        key: `${TENANT_A}/sms-topup-proofs/random-uuid.webp`,
        mimeType: 'image/webp',
        sizeBytes: 42000,
        originalBytes: 250000,
        provider: 'r2',
      }),
      getSignedReadUrl: vi
        .fn()
        .mockResolvedValue(
          'https://r2.example.cloudflarestorage.com/signed-proof?X-Amz-Expires=300',
        ),
      getBuffer: vi.fn().mockResolvedValue({
        buffer: Buffer.from('RIFF....WEBP'),
        mimeType: 'image/webp',
      }),
      delete: vi.fn().mockResolvedValue(undefined),
    };

    service = new SmsTopupRequestService(
      mockTenantDb,
      mockWalletService,
      mockAuditService,
      mockFieldEncryption,
      mockStorageService,
    );
  });

  describe('1. Input Allowlist Validation (Negative Tests)', () => {
    it('rejects unknown/injected fields like status or tenantId on request creation', () => {
      expect(() =>
        createSmsTopupRequestSchema.parse({
          amountPoisha: 50000,
          paymentMethod: 'BKASH',
          transactionId: 'BKS123456',
          status: 'APPROVED',
        }),
      ).toThrow();

      expect(() =>
        createSmsTopupRequestSchema.parse({
          amountPoisha: 50000,
          paymentMethod: 'BKASH',
          transactionId: 'BKS123456',
          tenantId: TENANT_B,
        }),
      ).toThrow();
    });

    it('rejects invalid amounts, unsupported methods, and malformed transaction IDs', () => {
      // Below 10 BDT minimum
      expect(() =>
        createSmsTopupRequestSchema.parse({
          amountPoisha: 500,
          paymentMethod: 'BKASH',
          transactionId: 'BKS12345',
        }),
      ).toThrow();

      // Negative / floating point
      expect(() =>
        createSmsTopupRequestSchema.parse({
          amountPoisha: -10000,
          paymentMethod: 'BKASH',
          transactionId: 'BKS12345',
        }),
      ).toThrow();
      expect(() =>
        createSmsTopupRequestSchema.parse({
          amountPoisha: 1000.5,
          paymentMethod: 'BKASH',
          transactionId: 'BKS12345',
        }),
      ).toThrow();

      // Malicious TrxID characters
      expect(() =>
        createSmsTopupRequestSchema.parse({
          amountPoisha: 10000,
          paymentMethod: 'NAGAD',
          transactionId: 'TRX; DROP TABLE sms_wallets;--',
        }),
      ).toThrow();
    });

    it('requires a meaningful rejection reason and rejects unknown fields in review schemas', () => {
      expect(() => rejectSmsTopupRequestSchema.parse({ reviewNote: 'no' })).toThrow();
      expect(() =>
        approveSmsTopupRequestSchema.parse({ reviewNote: 'ok', amountPoisha: 9999999 }),
      ).toThrow();
    });
  });

  describe('2. Privilege Escalation Guard on Direct Wallet Top-up', () => {
    it('blocks tenant ADMIN from directly crediting wallet via POST /wallet/topup', async () => {
      const controller = new NotificationsController(
        {} as any,
        mockWalletService,
        {} as any,
        {} as any,
        service,
      );

      await expect(
        controller.topupWallet({ user: TENANT_ADMIN } as any, {
          amountPoisha: 100000,
          idempotencyKey: 'free-money-attempt-1',
          description: 'Self credit exploit',
        }),
      ).rejects.toThrow(ForbiddenException);

      expect(mockWalletService.topupWallet).not.toHaveBeenCalled();
    });

    it('allows platform SUPER_ADMIN to invoke direct wallet top-up', async () => {
      const controller = new NotificationsController(
        {} as any,
        mockWalletService,
        {} as any,
        {} as any,
        service,
      );

      await controller.topupWallet({ user: SUPER_ADMIN } as any, {
        amountPoisha: 50000,
        idempotencyKey: 'super-admin-adjustment-1',
        description: 'Platform adjustment',
      });

      expect(mockWalletService.topupWallet).toHaveBeenCalledTimes(1);
    });
  });

  describe('3. Tenant Submission, PII Encryption & Replay Protection', () => {
    it('creates a PENDING request, encrypts senderNumber, masks it in audit/response, and never credits wallet', async () => {
      mockTx.smsTopupRequest.findFirst.mockResolvedValueOnce(null);
      const now = new Date('2026-12-14T00:00:00Z');
      mockTx.smsTopupRequest.create.mockResolvedValueOnce({
        id: REQUEST_ID,
        tenantId: TENANT_A,
        requestedBy: TENANT_ADMIN.userId,
        amountPoisha: 100000n,
        paymentMethod: 'BKASH',
        transactionId: 'BKS9A8X2KP',
        senderNumberEnc: 'enc_v1_01711223344',
        note: 'Monthly recharge',
        status: 'PENDING',
        reviewedBy: null,
        reviewedAt: null,
        reviewNote: null,
        createdAt: now,
        updatedAt: now,
      });

      const result = await service.submitRequest(
        TENANT_A,
        TENANT_ADMIN,
        {
          amountPoisha: 100000,
          paymentMethod: 'BKASH',
          transactionId: 'bks9a8x2kp',
          senderNumber: '01711223344',
          note: 'Monthly recharge',
        },
        '127.0.0.1',
      );

      expect(mockFieldEncryption.encryptField).toHaveBeenCalledWith('01711223344');
      expect(mockTx.smsTopupRequest.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenantId: TENANT_A,
          transactionId: 'BKS9A8X2KP',
          senderNumberEnc: 'enc_v1_01711223344',
          status: 'PENDING',
        }),
      });
      expect(result.status).toBe('PENDING');
      expect(result.transactionId).toBe('BKS9A8X2KP');
      expect(result.senderNumberMasked).toBe('017****3344');
      // Wallet must NEVER be credited on tenant submit
      expect(mockWalletService.topupWallet).not.toHaveBeenCalled();
      // Audit log must NOT contain plaintext sender number
      expect(mockAuditService.record).toHaveBeenCalledWith(
        mockTx,
        expect.objectContaining({
          tenantId: TENANT_A,
          action: 'SMS_TOPUP_REQUEST_SUBMITTED',
          newValues: expect.objectContaining({
            senderNumberMasked: '017****3344',
          }),
        }),
      );
    });

    it('blocks duplicate/replayed TrxID across tenants with a generic ConflictException', async () => {
      mockTx.smsTopupRequest.findFirst.mockResolvedValueOnce({ id: 'existing-other-tenant-req' });

      await expect(
        service.submitRequest(
          TENANT_B,
          { ...TENANT_ADMIN, tenantId: TENANT_B },
          {
            amountPoisha: 100000,
            paymentMethod: 'BKASH',
            transactionId: 'BKS9A8X2KP',
          },
        ),
      ).rejects.toThrow(ConflictException);

      expect(mockTx.smsTopupRequest.create).not.toHaveBeenCalled();
    });
  });

  describe('4. Super Admin Atomic Approval & Double-Approve Protection', () => {
    it('atomically approves request, credits tenant wallet in same tx with deterministic idempotencyKey, and audits', async () => {
      const createdAt = new Date('2026-12-14T00:00:00Z');
      const reviewedAt = new Date('2026-12-14T00:05:00Z');

      mockTx.smsTopupRequest.findUnique.mockResolvedValueOnce({
        id: REQUEST_ID,
        tenantId: TENANT_A,
        requestedBy: TENANT_ADMIN.userId,
        amountPoisha: 100000n,
        paymentMethod: 'BKASH',
        transactionId: 'BKS9A8X2KP',
        senderNumberEnc: 'enc_v1_01711223344',
        note: null,
        status: 'PENDING',
        reviewedBy: null,
        reviewedAt: null,
        reviewNote: null,
        createdAt,
        updatedAt: createdAt,
      });

      mockTx.smsTopupRequest.updateMany.mockResolvedValueOnce({ count: 1 });
      mockTx.smsTopupRequest.findUniqueOrThrow.mockResolvedValueOnce({
        id: REQUEST_ID,
        tenantId: TENANT_A,
        requestedBy: TENANT_ADMIN.userId,
        amountPoisha: 100000n,
        paymentMethod: 'BKASH',
        transactionId: 'BKS9A8X2KP',
        senderNumberEnc: 'enc_v1_01711223344',
        note: null,
        status: 'APPROVED',
        reviewedBy: SUPER_ADMIN_ID,
        reviewedAt,
        reviewNote: 'Verified in bKash app',
        createdAt,
        updatedAt: reviewedAt,
      });

      const res = await service.approveRequest(
        SUPER_ADMIN_ID,
        '10.0.0.1',
        REQUEST_ID,
        'Verified in bKash app',
      );

      expect(mockTenantDb.run).toHaveBeenCalledWith(
        { tenantId: TENANT_A, userId: SUPER_ADMIN_ID },
        expect.any(Function),
      );
      expect(mockWalletService.topupWallet).toHaveBeenCalledWith(
        TENANT_A,
        100000,
        expect.objectContaining({
          idempotencyKey: `sms_topup_req:${REQUEST_ID}`,
          referenceType: 'MANUAL_TOPUP_REQUEST',
          referenceId: 'BKS9A8X2KP',
        }),
        mockTx,
      );
      expect(mockAuditService.record).toHaveBeenCalledWith(
        mockTx,
        expect.objectContaining({
          tenantId: TENANT_A,
          action: 'SMS_TOPUP_REQUEST_APPROVED',
          entityId: REQUEST_ID,
        }),
      );
      expect(res.request.status).toBe('APPROVED');
      expect(res.wallet.balancePoisha).toBe(150000);
    });

    it('prevents double-approval when request is already APPROVED or lost a concurrent race', async () => {
      mockTx.smsTopupRequest.findUnique.mockResolvedValueOnce({
        id: REQUEST_ID,
        tenantId: TENANT_A,
        status: 'APPROVED',
        amountPoisha: 100000n,
      });

      await expect(service.approveRequest(SUPER_ADMIN_ID, '10.0.0.1', REQUEST_ID)).rejects.toThrow(
        ConflictException,
      );
      expect(mockWalletService.topupWallet).not.toHaveBeenCalled();

      // Race condition: status looked PENDING on read, but updateMany matches 0 rows
      mockTx.smsTopupRequest.findUnique.mockResolvedValueOnce({
        id: REQUEST_ID,
        tenantId: TENANT_A,
        status: 'PENDING',
        amountPoisha: 100000n,
        paymentMethod: 'NAGAD',
        transactionId: 'NGD112233',
      });
      mockTx.smsTopupRequest.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(service.approveRequest(SUPER_ADMIN_ID, '10.0.0.1', REQUEST_ID)).rejects.toThrow(
        ConflictException,
      );
      expect(mockWalletService.topupWallet).not.toHaveBeenCalled();
    });

    it('rejects malformed non-UUID requestId', async () => {
      await expect(
        service.approveRequest(SUPER_ADMIN_ID, '10.0.0.1', 'not-a-uuid'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('5. Super Admin Rejection & Platform Controller Pagination', () => {
    it('rejects a PENDING request with audit log and NEVER touches wallet balance', async () => {
      const now = new Date('2026-12-14T00:00:00Z');
      mockTx.smsTopupRequest.findUnique.mockResolvedValueOnce({
        id: REQUEST_ID,
        tenantId: TENANT_A,
        status: 'PENDING',
        amountPoisha: 50000n,
        paymentMethod: 'NAGAD',
        transactionId: 'NGD554433',
      });
      mockTx.smsTopupRequest.updateMany.mockResolvedValueOnce({ count: 1 });
      mockTx.smsTopupRequest.findUniqueOrThrow.mockResolvedValueOnce({
        id: REQUEST_ID,
        tenantId: TENANT_A,
        requestedBy: TENANT_ADMIN.userId,
        amountPoisha: 50000n,
        paymentMethod: 'NAGAD',
        transactionId: 'NGD554433',
        senderNumberEnc: null,
        note: null,
        status: 'REJECTED',
        reviewedBy: SUPER_ADMIN_ID,
        reviewedAt: now,
        reviewNote: 'TrxID not found in Nagad statement',
        createdAt: now,
        updatedAt: now,
      });

      const controller = new PlatformSmsTopupController(service);
      const rejected = await controller.rejectRequest(
        { user: SUPER_ADMIN } as any,
        '10.0.0.1',
        REQUEST_ID,
        { reviewNote: 'TrxID not found in Nagad statement' },
      );

      expect(rejected.status).toBe('REJECTED');
      expect(rejected.reviewNote).toBe('TrxID not found in Nagad statement');
      expect(mockWalletService.topupWallet).not.toHaveBeenCalled();
      expect(mockAuditService.record).toHaveBeenCalledWith(
        mockTx,
        expect.objectContaining({
          tenantId: TENANT_A,
          action: 'SMS_TOPUP_REQUEST_REJECTED',
        }),
      );
    });

    it('clamps pagination limit to hard max 50 and enforces tenant-scoped listing', async () => {
      mockTx.smsTopupRequest.findMany.mockResolvedValueOnce([]);
      mockTx.smsTopupRequest.count.mockResolvedValueOnce(0);

      const res = await service.listTenantRequests(TENANT_A, { page: 1, limit: 999 });
      expect(res.pagination.limit).toBe(50);
      expect(mockTenantDb.run).toHaveBeenCalledWith(TENANT_A, expect.any(Function));
      expect(mockTx.smsTopupRequest.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenantId: TENANT_A }, take: 50 }),
      );
    });
  });

  describe('6. Compressed Payment Screenshot Upload to Cloudflare R2 & Signed URLs', () => {
    it('compresses and uploads payment screenshot to tenant-scoped R2 key, and returns signed URLs', async () => {
      mockTx.smsTopupRequest.findFirst.mockResolvedValueOnce(null);
      const now = new Date('2026-12-14T00:00:00Z');
      mockTx.smsTopupRequest.create.mockResolvedValueOnce({
        id: REQUEST_ID,
        tenantId: TENANT_A,
        requestedBy: TENANT_ADMIN.userId,
        amountPoisha: 100000n,
        paymentMethod: 'BKASH',
        transactionId: 'BKSPROOF01',
        senderNumberEnc: null,
        proofStorageKey: `${TENANT_A}/sms-topup-proofs/random-uuid.webp`,
        proofMimeType: 'image/webp',
        proofSizeBytes: 42000,
        note: null,
        status: 'PENDING',
        reviewedBy: null,
        reviewedAt: null,
        reviewNote: null,
        createdAt: now,
        updatedAt: now,
      });

      const dummyBase64 = Buffer.from('fake-valid-image-bytes-for-unit-test').toString('base64');
      const result = await service.submitRequest(TENANT_A, TENANT_ADMIN, {
        amountPoisha: 100000,
        paymentMethod: 'BKASH',
        transactionId: 'bksproof01',
        paymentProofBase64: `data:image/png;base64,${dummyBase64}`,
      });

      expect(mockStorageService.upload).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: TENANT_A,
          category: 'sms-topup-proofs',
          optimize: true,
          optimizeOptions: expect.objectContaining({
            allowedKinds: ['image'],
            outputFormat: 'webp',
          }),
        }),
      );
      expect(result.hasPaymentProof).toBe(true);
      expect(result.proofMimeType).toBe('image/webp');
      expect(result.proofSizeBytes).toBe(42000);

      // Super Admin fetches short-lived Cloudflare R2 signed URL
      mockTx.smsTopupRequest.findUnique.mockResolvedValueOnce({
        tenantId: TENANT_A,
        proofStorageKey: `${TENANT_A}/sms-topup-proofs/random-uuid.webp`,
        proofMimeType: 'image/webp',
        proofSizeBytes: 42000,
      });

      const proofUrl = await service.getPlatformProofUrl(SUPER_ADMIN_ID, REQUEST_ID);
      expect(proofUrl.provider).toBe('r2');
      expect(proofUrl.expiresInSeconds).toBe(300);
      expect(proofUrl.url).toContain('r2.example.cloudflarestorage.com');
    });

    it('cleans up uploaded R2 screenshot if DB insert fails (no orphan files)', async () => {
      mockTx.smsTopupRequest.findFirst.mockResolvedValueOnce(null);
      mockTx.smsTopupRequest.create.mockRejectedValueOnce({ code: 'P2002' });

      const dummyBase64 = Buffer.from('fake-valid-image-bytes-for-unit-test').toString('base64');
      await expect(
        service.submitRequest(TENANT_A, TENANT_ADMIN, {
          amountPoisha: 100000,
          paymentMethod: 'BKASH',
          transactionId: 'BKSORPHAN1',
          paymentProofBase64: dummyBase64,
        }),
      ).rejects.toThrow(ConflictException);

      expect(mockStorageService.delete).toHaveBeenCalledWith(
        TENANT_A,
        `${TENANT_A}/sms-topup-proofs/random-uuid.webp`,
      );
    });

    it('rejects malformed Base64 screenshot payload and blocks cross-tenant proof lookup', async () => {
      mockTx.smsTopupRequest.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.submitRequest(TENANT_A, TENANT_ADMIN, {
          amountPoisha: 100000,
          paymentMethod: 'BKASH',
          transactionId: 'BKSBADB64',
          paymentProofBase64: '!!!not-valid-base64-payload-with-symbols!!!',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockStorageService.upload).not.toHaveBeenCalled();

      // Cross-tenant IDOR check: Tenant B looks up Tenant A's request -> returns null -> NotFound
      mockTx.smsTopupRequest.findFirst.mockResolvedValueOnce(null);
      await expect(service.getTenantProofUrl(TENANT_B, REQUEST_ID)).rejects.toThrow(
        /Payment screenshot not found/i,
      );
    });
  });
});
