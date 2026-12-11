import crypto from 'node:crypto';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DunningStage,
  PlatformInvoiceLineType,
  PlatformLedgerEntryType,
  PlatformPaymentMethod,
  RefundApprovalStatus,
  SubscriptionStatus,
} from '@prisma/client';
import { PlatformPaymentsService } from '../services/platform-payments.service.js';
import { DunningService } from '../services/dunning.service.js';
import { InvoiceGeneratorService } from '../services/invoice-generator.service.js';
import { TenantSubscriptionsService } from '../services/tenant-subscriptions.service.js';
import { BillingPermissionGuard } from '../guards/billing-permission.guard.js';
import { sandboxPaymentSchema } from '../dto/payment.dto.js';
import { TenantBillingController } from '../controllers/tenant-billing.controller.js';

describe('Subscriptions & Platform Billing Security Tests', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const TENANT_B = '22222222-2222-2222-2222-222222222222';
  const MAKER_USER_ID = '33333333-3333-3333-3333-333333333333';
  const CHECKER_USER_ID = '44444444-4444-4444-4444-444444444444';
  const INVOICE_ID = '55555555-5555-5555-5555-555555555555';
  const WEBHOOK_SECRET = 'dev_billing_webhook_secret_32_bytes_min_length!';

  let mockTenantDb: any;
  let mockAuditService: any;
  let mockEventBus: any;
  let mockBillingLedgerService: any;
  let mockUsageMeteringService: any;

  beforeEach(() => {
    mockTenantDb = {
      run: vi.fn(),
      runPlatform: vi.fn(),
    };
    mockAuditService = {
      record: vi.fn().mockResolvedValue(undefined),
    };
    mockEventBus = {
      emit: vi.fn().mockResolvedValue(undefined),
    };
    mockBillingLedgerService = {
      recordEntry: vi.fn().mockResolvedValue({ id: 'ledger-entry-1' }),
      getTenantBalance: vi.fn().mockResolvedValue(0),
      listLedgerEntries: vi.fn().mockResolvedValue([]),
    };
    mockUsageMeteringService = {
      meterTenantUsage: vi.fn().mockResolvedValue({
        studentCountSnapshot: 150,
        peakStudentCount: 150,
        smsCount: 20,
        hardwareUnitsCount: 0,
      }),
    };
  });

  describe('1. Idempotent Invoice Generation & Duplicate Prevention', () => {
    it('returns existing invoice on duplicate generation run without duplicating ledger entries or lines', async () => {
      const existingInvoice = {
        id: INVOICE_ID,
        tenantId: TENANT_A,
        subscriptionId: 'sub-1',
        invoiceNumber: 'PINV-202611-00001',
        billingPeriodStart: new Date('2026-11-01T00:00:00Z'),
        billingPeriodEnd: new Date('2026-12-01T00:00:00Z'),
        dueDate: new Date('2026-11-16T00:00:00Z'),
        totalNetAmountPoisha: 300000,
        pdfStoragePath: '/invoices/platform/PINV-202611-00001.pdf',
        lines: [
          {
            description: 'Basic Plan',
            descriptionBn: 'বেসিক প্ল্যান',
            lineType: PlatformInvoiceLineType.STUDENT_METERED,
            quantity: 1,
            unitPricePoisha: 300000,
            totalAmountPoisha: 300000,
          },
        ],
      };

      const mockTx = {
        platformInvoice: {
          findUnique: vi.fn().mockResolvedValue(existingInvoice),
          create: vi.fn(),
        },
      };

      mockTenantDb = {
        runPlatform: vi.fn().mockImplementation((_opts, callback) => callback(mockTx)),
      };

      const service = new InvoiceGeneratorService(
        mockTenantDb,
        mockAuditService,
        mockEventBus,
        mockBillingLedgerService,
        mockUsageMeteringService,
      );

      const result = await service.generateInvoice({
        tenantId: TENANT_A,
        billingPeriodStart: '2026-11-01T00:00:00.000Z',
        billingPeriodEnd: '2026-12-01T00:00:00.000Z',
      });

      expect(result.invoiceId).toBe(INVOICE_ID);
      expect(result.invoiceNumber).toBe('PINV-202611-00001');
      // Verify no new invoice was created
      expect(mockTx.platformInvoice.create).not.toHaveBeenCalled();
      // Verify no duplicate ledger entry was recorded
      expect(mockBillingLedgerService.recordEntry).not.toHaveBeenCalled();
      // Verify no duplicate domain event was emitted
      expect(mockEventBus.emit).not.toHaveBeenCalled();
    });
  });

  describe('2. Gap-Free Invoice Number Generation', () => {
    it('formats sequential gap-free numbers as PINV-YYYYMM-XXXXX with padding', async () => {
      const mockTx = {
        $queryRaw: vi.fn().mockResolvedValue([{ last_sequence: 7 }]),
      };

      mockTenantDb = {
        runPlatform: vi.fn().mockImplementation((_opts, callback) => callback(mockTx)),
      };

      const service = new InvoiceGeneratorService(
        mockTenantDb,
        mockAuditService,
        mockEventBus,
        mockBillingLedgerService,
        mockUsageMeteringService,
      );

      const date = new Date('2026-11-21T15:00:00Z');
      const invoiceNumber = await service.generateSequentialInvoiceNumber(mockTx as any, date);

      expect(invoiceNumber).toBe('PINV-202611-00007');
    });
  });

  describe('3. Payment Gateway Webhook Verification & Anti-Replay', () => {
    let paymentsService: PlatformPaymentsService;

    beforeEach(() => {
      process.env.PLATFORM_BILLING_WEBHOOK_SECRET = WEBHOOK_SECRET;
      mockTenantDb = {
        runPlatform: vi.fn(),
        run: vi.fn(),
      };
      paymentsService = new PlatformPaymentsService(
        mockTenantDb,
        mockAuditService,
        mockEventBus,
        mockBillingLedgerService,
      );
    });

    it('accepts valid HMAC SHA-256 signature within acceptable timestamp tolerance', () => {
      const timestamp = Math.floor(Date.now() / 1000);
      const amountPoisha = 300000;
      const idempotencyKey = 'webhook-tx-123';
      const message = `${INVOICE_ID}:${amountPoisha}:${idempotencyKey}:${timestamp}`;
      const validSignature = crypto
        .createHmac('sha256', WEBHOOK_SECRET)
        .update(message)
        .digest('hex');

      const isValid = paymentsService.verifyWebhookSignature({
        invoiceId: INVOICE_ID,
        amountPoisha,
        idempotencyKey,
        gatewayTransactionId: 'gw-txn-1',
        paymentMethod: PlatformPaymentMethod.ONLINE_BKASH,
        timestamp,
        signature: validSignature,
      });

      expect(isValid).toBe(true);
    });

    it('rejects forged or tampered webhook signature', () => {
      const timestamp = Math.floor(Date.now() / 1000);
      const forgedSignature = 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789';

      expect(() =>
        paymentsService.verifyWebhookSignature({
          invoiceId: INVOICE_ID,
          amountPoisha: 300000,
          idempotencyKey: 'webhook-tx-123',
          gatewayTransactionId: 'gw-txn-1',
          paymentMethod: PlatformPaymentMethod.ONLINE_BKASH,
          timestamp,
          signature: forgedSignature,
        }),
      ).toThrow(BadRequestException);
    });

    it('rejects replayed webhook with stale timestamp exceeding 300 seconds', () => {
      const staleTimestamp = Math.floor(Date.now() / 1000) - 400; // 400 seconds ago
      const amountPoisha = 300000;
      const idempotencyKey = 'webhook-tx-123';
      const message = `${INVOICE_ID}:${amountPoisha}:${idempotencyKey}:${staleTimestamp}`;
      const signature = crypto.createHmac('sha256', WEBHOOK_SECRET).update(message).digest('hex');

      expect(() =>
        paymentsService.verifyWebhookSignature({
          invoiceId: INVOICE_ID,
          amountPoisha,
          idempotencyKey,
          gatewayTransactionId: 'gw-txn-1',
          paymentMethod: PlatformPaymentMethod.ONLINE_BKASH,
          timestamp: staleTimestamp,
          signature,
        }),
      ).toThrow('Webhook timestamp outside acceptable tolerance window');
    });

    it('rejects truncated or malformed signature length without crashing with RangeError', () => {
      const timestamp = Math.floor(Date.now() / 1000);
      expect(() =>
        paymentsService.verifyWebhookSignature({
          invoiceId: INVOICE_ID,
          amountPoisha: 300000,
          idempotencyKey: 'webhook-tx-123',
          gatewayTransactionId: 'gw-txn-1',
          paymentMethod: PlatformPaymentMethod.ONLINE_BKASH,
          timestamp,
          signature: 'short', // Truncated signature (< 64 chars)
        }),
      ).toThrow(BadRequestException);

      expect(() =>
        paymentsService.verifyWebhookSignature({
          invoiceId: INVOICE_ID,
          amountPoisha: 300000,
          idempotencyKey: 'webhook-tx-123',
          gatewayTransactionId: 'gw-txn-1',
          paymentMethod: PlatformPaymentMethod.ONLINE_BKASH,
          timestamp,
          signature: '', // Empty string signature
        }),
      ).toThrow(BadRequestException);
    });

    it('rejects payment amount that exceeds invoice due balance', async () => {
      const timestamp = Math.floor(Date.now() / 1000);
      const amountPoisha = 500000; // Exceeds due balance
      const idempotencyKey = 'webhook-tx-exceed';
      const message = `${INVOICE_ID}:${amountPoisha}:${idempotencyKey}:${timestamp}`;
      const signature = crypto.createHmac('sha256', WEBHOOK_SECRET).update(message).digest('hex');

      const mockTx = {
        platformPayment: {
          findUnique: vi.fn().mockResolvedValue(null),
        },
        platformInvoice: {
          findUnique: vi.fn().mockResolvedValue({
            id: INVOICE_ID,
            tenantId: TENANT_A,
            dueAmountPoisha: 300000, // Due is only 300,000 poisha
          }),
        },
      };

      mockTenantDb.runPlatform = vi.fn().mockImplementation((_opts, cb) => cb(mockTx));

      await expect(
        paymentsService.handleWebhookPayment({
          invoiceId: INVOICE_ID,
          amountPoisha,
          idempotencyKey,
          gatewayTransactionId: 'gw-txn-exceed',
          paymentMethod: PlatformPaymentMethod.ONLINE_BKASH,
          timestamp,
          signature,
        }),
      ).rejects.toThrow('does not match valid invoice balance');
    });
  });

  describe('4. Dunning Lifecycle Stage Transitions (Time-Travel Fixture)', () => {
    it.each([
      {
        scenario: 'Day 0 (On due date): Stage remains NONE',
        daysPastDue: 0,
        expectedStage: DunningStage.NONE,
        expectedAction: 'NO_CHANGE',
      },
      {
        scenario: 'Day 2 (Overdue 2 days): Stage transitions to WARNING (Banner notice)',
        daysPastDue: 2,
        expectedStage: DunningStage.WARNING,
        expectedAction: 'WARNING_NOTICE_SENT',
      },
      {
        scenario: 'Day 9 (Overdue 9 days): Stage transitions to RESTRICTED (Read-Only Mode)',
        daysPastDue: 9,
        expectedStage: DunningStage.RESTRICTED,
        expectedAction: 'READ_ONLY_MODE_ACTIVATED',
      },
      {
        scenario: 'Day 16 (Overdue 16 days): Stage transitions to SUSPENDED (Tenant Suspended)',
        daysPastDue: 16,
        expectedStage: DunningStage.SUSPENDED,
        expectedAction: 'TENANT_SUSPENDED',
      },
    ])('$scenario', async ({ daysPastDue, expectedStage, expectedAction }) => {
      const dueDate = new Date('2026-11-01T00:00:00Z');
      const asOfDate = new Date(dueDate);
      asOfDate.setUTCDate(asOfDate.getUTCDate() + daysPastDue);

      const mockSubscription = {
        id: 'sub-1',
        tenantId: TENANT_A,
        status: SubscriptionStatus.ACTIVE,
        dunningStage: DunningStage.NONE,
        superAdminOverride: false,
        overrideExpiresAt: null,
        invoices:
          daysPastDue > 0
            ? [
                {
                  id: INVOICE_ID,
                  dueDate,
                  dueAmountPoisha: 300000,
                },
              ]
            : [],
      };

      const mockTx = {
        tenantSubscription: {
          findUnique: vi.fn().mockResolvedValue(mockSubscription),
          update: vi.fn().mockResolvedValue({ ...mockSubscription, dunningStage: expectedStage }),
        },
      };

      mockTenantDb.runPlatform = vi.fn().mockImplementation((_opts: any, cb: any) => cb(mockTx));

      const dunningService = new DunningService(mockTenantDb, mockAuditService, mockEventBus);

      const result = await dunningService.evaluateTenantDunning(TENANT_A, asOfDate);

      expect(result.newStage).toBe(expectedStage);
      expect(result.actionTaken).toBe(expectedAction);
    });

    it('super admin override suppresses suspension and keeps stage at WARNING', async () => {
      const dueDate = new Date('2026-11-01T00:00:00Z');
      const asOfDate = new Date('2026-11-20T00:00:00Z'); // 19 days overdue (would be SUSPENDED)
      const overrideExpiry = new Date('2026-11-30T00:00:00Z'); // Override active

      const mockSubscription = {
        id: 'sub-1',
        tenantId: TENANT_A,
        status: SubscriptionStatus.PAST_DUE,
        dunningStage: DunningStage.NONE,
        superAdminOverride: true,
        overrideReason: 'Special extension granted by platform management',
        overrideExpiresAt: overrideExpiry,
        invoices: [
          {
            id: INVOICE_ID,
            dueDate,
            dueAmountPoisha: 300000,
          },
        ],
      };

      const mockTx = {
        tenantSubscription: {
          findUnique: vi.fn().mockResolvedValue(mockSubscription),
          update: vi
            .fn()
            .mockResolvedValue({ ...mockSubscription, dunningStage: DunningStage.WARNING }),
        },
      };

      mockTenantDb.runPlatform = vi.fn().mockImplementation((_opts: any, cb: any) => cb(mockTx));

      const dunningService = new DunningService(mockTenantDb, mockAuditService, mockEventBus);

      const result = await dunningService.evaluateTenantDunning(TENANT_A, asOfDate);

      expect(result.newStage).toBe(DunningStage.WARNING);
      expect(result.actionTaken).toBe('WARNING_NOTICE_SENT');
    });

    it('verifies non-payment NEVER deletes tenant data (preserves tenant records intact)', async () => {
      // Dunning service only updates status to SUSPENDED, never invokes delete
      const dueDate = new Date('2026-11-01T00:00:00Z');
      const asOfDate = new Date('2026-11-25T00:00:00Z'); // 24 days overdue

      const mockSubscription = {
        id: 'sub-1',
        tenantId: TENANT_A,
        status: SubscriptionStatus.PAST_DUE,
        dunningStage: DunningStage.RESTRICTED,
        superAdminOverride: false,
        invoices: [{ id: INVOICE_ID, dueDate, dueAmountPoisha: 300000 }],
      };

      const mockTx = {
        tenantSubscription: {
          findUnique: vi.fn().mockResolvedValue(mockSubscription),
          update: vi
            .fn()
            .mockResolvedValue({ ...mockSubscription, status: SubscriptionStatus.SUSPENDED }),
          delete: vi.fn(),
        },
        tenant: {
          delete: vi.fn(),
        },
      };

      mockTenantDb.runPlatform = vi.fn().mockImplementation((_opts: any, cb: any) => cb(mockTx));

      const dunningService = new DunningService(mockTenantDb, mockAuditService, mockEventBus);
      await dunningService.evaluateTenantDunning(TENANT_A, asOfDate);

      expect(mockTx.tenant.delete).not.toHaveBeenCalled();
      expect(mockTx.tenantSubscription.delete).not.toHaveBeenCalled();
      expect(mockTx.tenantSubscription.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: SubscriptionStatus.SUSPENDED,
            dunningStage: DunningStage.SUSPENDED,
          }),
        }),
      );
    });
  });

  describe('5. Maker-Checker Enforcement on Platform Refunds', () => {
    let paymentsService: PlatformPaymentsService;

    beforeEach(() => {
      paymentsService = new PlatformPaymentsService(
        mockTenantDb,
        mockAuditService,
        mockEventBus,
        mockBillingLedgerService,
      );
    });

    it('strictly forbids maker from approving their own refund request', async () => {
      const mockRefund = {
        id: 'refund-1',
        tenantId: TENANT_A,
        invoiceId: INVOICE_ID,
        amountPoisha: 100000,
        status: RefundApprovalStatus.PENDING_CHECKER,
        makerUserId: MAKER_USER_ID,
        invoice: {
          id: INVOICE_ID,
          paidAmountPoisha: 300000,
          totalNetAmountPoisha: 300000,
        },
      };

      const mockTx = {
        platformRefundRequest: {
          findUnique: vi.fn().mockResolvedValue(mockRefund),
          update: vi.fn(),
        },
        platformInvoice: {
          findUniqueOrThrow: vi.fn().mockResolvedValue({
            id: INVOICE_ID,
            paidAmountPoisha: 300000,
            totalNetAmountPoisha: 300000,
          }),
          update: vi.fn().mockResolvedValue({}),
        },
      };

      mockTenantDb.runPlatform = vi.fn().mockImplementation((_opts: any, cb: any) => cb(mockTx));

      // Attempt approval using MAKER_USER_ID as the checker
      await expect(paymentsService.approveRefund('refund-1', MAKER_USER_ID)).rejects.toThrow(
        'Maker-Checker Violation: The user who created the refund request cannot approve it',
      );

      expect(mockTx.platformRefundRequest.update).not.toHaveBeenCalled();
      expect(mockBillingLedgerService.recordEntry).not.toHaveBeenCalled();
    });

    it('allows distinct checker to approve refund and records reversing ledger debit', async () => {
      const mockRefund = {
        id: 'refund-1',
        tenantId: TENANT_A,
        invoiceId: INVOICE_ID,
        amountPoisha: 100000,
        reason: 'Overcharged student count adjustment',
        status: RefundApprovalStatus.PENDING_CHECKER,
        makerUserId: MAKER_USER_ID,
        invoice: {
          id: INVOICE_ID,
          paidAmountPoisha: 300000,
          totalNetAmountPoisha: 300000,
        },
      };

      const mockTx = {
        platformRefundRequest: {
          findUnique: vi.fn().mockResolvedValue(mockRefund),
          update: vi
            .fn()
            .mockResolvedValue({ ...mockRefund, status: RefundApprovalStatus.APPROVED }),
        },
        platformInvoice: {
          findUniqueOrThrow: vi.fn().mockResolvedValue({
            id: INVOICE_ID,
            paidAmountPoisha: 300000,
            totalNetAmountPoisha: 300000,
          }),
          update: vi.fn().mockResolvedValue({}),
        },
      };

      mockTenantDb.runPlatform = vi.fn().mockImplementation((_opts: any, cb: any) => cb(mockTx));

      const result = await paymentsService.approveRefund(
        'refund-1',
        CHECKER_USER_ID,
        'Approved after review',
      );

      expect(result.status).toBe(RefundApprovalStatus.APPROVED);
      // Reversing debit entry recorded in immutable ledger
      expect(mockBillingLedgerService.recordEntry).toHaveBeenCalledWith(
        mockTx,
        expect.objectContaining({
          tenantId: TENANT_A,
          entryType: PlatformLedgerEntryType.REFUND_ISSUED,
          debitPoisha: 100000,
          makerUserId: MAKER_USER_ID,
          checkerUserId: CHECKER_USER_ID,
        }),
      );
      // Domain event emitted
      expect(mockEventBus.emit).toHaveBeenCalled();
    });
  });

  describe('6. Cross-Tenant Isolation', () => {
    it('prevents Tenant B from retrieving Tenant A invoice (NotFoundException)', async () => {
      const mockTx = {
        platformInvoice: {
          findUnique: vi.fn().mockResolvedValue(null), // Filtered out by tenantId_id
        },
      };

      mockTenantDb = {
        run: vi.fn().mockImplementation((tenantId, cb) => {
          // If Tenant B accesses, tx only queries within Tenant B
          expect(tenantId).toBe(TENANT_B);
          return cb(mockTx);
        }),
      };

      const invoiceService = new InvoiceGeneratorService(
        mockTenantDb,
        mockAuditService,
        mockEventBus,
        mockBillingLedgerService,
        mockUsageMeteringService,
      );

      await expect(invoiceService.getInvoiceById(INVOICE_ID, TENANT_B)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('7. Plan Tampering, Grandfathering and Downgrade Bypass Prevention', () => {
    it('rejects upgradeSubscription when target plan version has equal or lower fees', async () => {
      const mockTx = {
        tenantSubscription: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'sub-premium',
            tenantId: TENANT_A,
            planVersionId: 'ver-premium-1',
            currentPeriodStart: new Date('2026-11-01T00:00:00Z'),
            currentPeriodEnd: new Date('2026-12-01T00:00:00Z'),
            planVersion: {
              id: 'ver-premium-1',
              minimumMonthlyFeePoisha: 1000000, // 10,000 BDT
              perStudentMonthlyPoisha: 10000,
              isGrandfathered: false,
              effectiveTo: null,
              plan: { name: 'Premium', nameBn: 'প্রিমিয়াম' },
            },
          }),
        },
        subscriptionPlanVersion: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'ver-basic-1',
            minimumMonthlyFeePoisha: 300000, // 3,000 BDT (cheaper!)
            perStudentMonthlyPoisha: 4000,
            isGrandfathered: false,
            effectiveTo: null,
            plan: { name: 'Basic', nameBn: 'বেসিক' },
          }),
        },
      };

      mockTenantDb.runPlatform = vi.fn().mockImplementation((_opts, cb) => cb(mockTx));

      const subService = new TenantSubscriptionsService(
        mockTenantDb,
        mockAuditService,
        mockEventBus,
        mockBillingLedgerService,
        {} as any,
      );

      await expect(
        subService.upgradeSubscription(
          TENANT_A,
          { targetPlanVersionId: 'ver-basic-1', immediate: true },
          MAKER_USER_ID,
        ),
      ).rejects.toThrow('Cannot upgrade to a plan version with equal or lower fees');
    });

    it('rejects upgradeSubscription to grandfathered or expired plan versions', async () => {
      const mockTx = {
        tenantSubscription: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'sub-standard',
            tenantId: TENANT_A,
            planVersionId: 'ver-standard-1',
            currentPeriodStart: new Date('2026-11-01T00:00:00Z'),
            currentPeriodEnd: new Date('2026-12-01T00:00:00Z'),
            planVersion: {
              minimumMonthlyFeePoisha: 500000,
              perStudentMonthlyPoisha: 6000,
              isGrandfathered: false,
              effectiveTo: null,
            },
          }),
        },
        subscriptionPlanVersion: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'ver-old-premium',
            minimumMonthlyFeePoisha: 800000,
            perStudentMonthlyPoisha: 8000,
            isGrandfathered: true, // Grandfathered!
            effectiveTo: null,
            plan: { name: 'Old Premium', nameBn: 'পুরোনো প্রিমিয়াম' },
          }),
        },
      };

      mockTenantDb.runPlatform = vi.fn().mockImplementation((_opts, cb) => cb(mockTx));

      const subService = new TenantSubscriptionsService(
        mockTenantDb,
        mockAuditService,
        mockEventBus,
        mockBillingLedgerService,
        {} as any,
      );

      await expect(
        subService.upgradeSubscription(
          TENANT_A,
          { targetPlanVersionId: 'ver-old-premium', immediate: true },
          MAKER_USER_ID,
        ),
      ).rejects.toThrow('Cannot upgrade to a grandfathered plan version');
    });
  });

  describe('8. Dunning Cancellation Safety: Preserves Cancelled Status', () => {
    it('does NOT restore CANCELLED subscription to ACTIVE when overdue invoices are 0', async () => {
      const mockSubscription = {
        id: 'sub-cancelled',
        tenantId: TENANT_A,
        status: SubscriptionStatus.CANCELLED, // Cancelled subscription!
        dunningStage: DunningStage.WARNING,
        superAdminOverride: false,
        overrideExpiresAt: null,
        invoices: [], // Zero overdue invoices
      };

      let updatedData: any;
      const mockTx = {
        tenantSubscription: {
          findUnique: vi.fn().mockResolvedValue(mockSubscription),
          update: vi.fn().mockImplementation(({ data }) => {
            updatedData = data;
            return Promise.resolve({ ...mockSubscription, ...data });
          }),
        },
      };

      mockTenantDb.runPlatform = vi.fn().mockImplementation((_opts, cb) => cb(mockTx));

      const dunningService = new DunningService(mockTenantDb, mockAuditService, mockEventBus);

      const result = await dunningService.evaluateTenantDunning(TENANT_A, new Date());

      expect(updatedData.status).toBe(SubscriptionStatus.CANCELLED);
      expect(result.actionTaken).toBe('NO_CHANGE');
    });
  });

  describe('9. Billing RBAC, Allowlist Input Validation & Controller Tenant Scoping', () => {
    const VALID_RFC_UUID = '55555555-5555-4555-8555-555555555555';

    it('rejects invalid amounts, non-UUIDs, and unknown tenantId fields in sandboxPaymentSchema', () => {
      expect(() =>
        sandboxPaymentSchema.parse({
          invoiceId: 'not-a-uuid',
          amountPoisha: 1000,
        }),
      ).toThrow();

      expect(() =>
        sandboxPaymentSchema.parse({
          invoiceId: VALID_RFC_UUID,
          amountPoisha: -500,
        }),
      ).toThrow();

      expect(() =>
        sandboxPaymentSchema.parse({
          invoiceId: VALID_RFC_UUID,
          amountPoisha: 5000,
          tenantId: TENANT_B, // unknown field injection must fail strict()
        }),
      ).toThrow();

      const valid = sandboxPaymentSchema.parse({
        invoiceId: VALID_RFC_UUID,
        amountPoisha: 5000,
      });
      expect(valid.amountPoisha).toBe(5000);
    });

    it('enforces deny-by-default in BillingPermissionGuard', () => {
      const makeGuard = (perm: string) =>
        new BillingPermissionGuard({
          getAllAndOverride: vi.fn().mockReturnValue(perm),
        } as any);

      const makeCtx = (user?: any) =>
        ({
          getHandler: () => ({}),
          getClass: () => ({}),
          switchToHttp: () => ({
            getRequest: () => ({ user }),
          }),
        }) as any;

      expect(() => makeGuard('billing.view').canActivate(makeCtx(undefined))).toThrow(
        ForbiddenException,
      );
      expect(() =>
        makeGuard('billing.pay').canActivate(
          makeCtx({ userId: 'u1', role: 'TEACHER', permissions: [] }),
        ),
      ).toThrow(ForbiddenException);
      expect(
        makeGuard('billing.pay').canActivate(
          makeCtx({ userId: 'u2', role: 'HEADMASTER', permissions: [] }),
        ),
      ).toBe(true);
      expect(
        makeGuard('billing.view').canActivate(
          makeCtx({ userId: 'u3', role: 'ACCOUNTANT', permissions: ['billing.view'] }),
        ),
      ).toBe(true);
    });

    it('uses principal tenantId on TenantBillingController endpoints', async () => {
      const mockPaymentsService = {
        payWithSandboxGateway: vi.fn().mockResolvedValue({ status: 'COMPLETED' }),
      };
      const mockPlansService = {
        listPlans: vi
          .fn()
          .mockResolvedValue([{ id: 'plan-1', tier: 'STANDARD', name: 'Standard' }]),
      };
      const controller = new TenantBillingController(
        {} as any,
        {} as any,
        mockPaymentsService as any,
        {} as any,
        mockPlansService as any,
      );

      await controller.payWithSandbox({ invoiceId: VALID_RFC_UUID, amountPoisha: 150000 }, {
        user: { userId: MAKER_USER_ID, tenantId: TENANT_A, role: 'PRINCIPAL' },
      } as any);
      expect(mockPaymentsService.payWithSandboxGateway).toHaveBeenCalledWith(
        TENANT_A,
        VALID_RFC_UUID,
        150000,
        MAKER_USER_ID,
      );

      const plans = await controller.listAvailablePlans();
      expect(plans).toHaveLength(1);
    });
  });
});
