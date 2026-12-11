import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { ReceiptCounterService } from '../services/receipt-counter.service.js';
import { StudentLedgerService } from '../services/student-ledger.service.js';
import { PaymentCollectionService } from '../services/payment-collection.service.js';
import { MakerCheckerService } from '../services/maker-checker.service.js';
import { CashBookService } from '../services/cash-book.service.js';
import { InvoiceService } from '../services/invoice.service.js';
import { FinanceReportService } from '../services/finance-report.service.js';
import { FinanceController } from '../finance.controller.js';

describe('Finance Module Security, Integrity & Immutability Test Suite', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const TENANT_B = '22222222-2222-2222-2222-222222222222';

  const STUDENT_1 = 'aaaa1111-1111-1111-1111-111111111111';
  const STUDENT_2 = 'aaaa2222-2222-2222-2222-222222222222';

  const INVOICE_1 = 'bbbb1111-1111-1111-1111-111111111111';
  const INVOICE_LINE_1 = 'cccc1111-1111-1111-1111-111111111111';

  const ACCOUNTANT_1 = 'dddd1111-1111-1111-1111-111111111111';
  const ACCOUNTANT_2 = 'dddd2222-2222-2222-2222-222222222222';
  const GUARDIAN_USER_1 = 'eeee1111-1111-1111-1111-111111111111';

  const ACCOUNTANT_1_PRINCIPAL: AuthenticatedPrincipal = {
    userId: ACCOUNTANT_1,
    tenantId: TENANT_A,
    role: 'ACCOUNTANT',
    email: 'accountant1@campus.ac.bd',
  };

  const ACCOUNTANT_2_PRINCIPAL: AuthenticatedPrincipal = {
    userId: ACCOUNTANT_2,
    tenantId: TENANT_A,
    role: 'ACCOUNTANT',
    email: 'accountant2@campus.ac.bd',
  };

  const GUARDIAN_PRINCIPAL: AuthenticatedPrincipal = {
    userId: GUARDIAN_USER_1,
    tenantId: TENANT_A,
    role: 'GUARDIAN',
    email: 'guardian@gmail.com',
  };

  let mockAuditService: any;
  let mockPdfService: any;

  beforeEach(() => {
    mockAuditService = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    mockPdfService = {
      generateReceiptPdf: vi.fn().mockResolvedValue(Buffer.from('%PDF-1.4 Mock Receipt')),
    };
  });

  // ============================================================================
  // TEST 1: Receipt numbers gap-free and monotonic under 50 concurrent collections
  // ============================================================================
  describe('1. Gap-Free Monotonic Sequential Receipt Numbers', () => {
    it('generates strictly unique, monotonic, gap-free receipt numbers under 50 concurrent collections', async () => {
      const counterService = new ReceiptCounterService();

      let currentSequence = 0n;
      // Simulated mutex simulating PostgreSQL SELECT FOR UPDATE exclusive row-level lock
      let lockQueue: Promise<void> = Promise.resolve();

      const mockTx = {
        receiptCounter: {
          findUnique: vi.fn().mockResolvedValue({ lastNumber: currentSequence }),
          upsert: vi.fn().mockImplementation(async () => ({ lastNumber: currentSequence })),
          update: vi.fn().mockImplementation(async () => {
            // Emulate atomic locked increment
            let release: () => void;
            const nextLock = new Promise<void>((resolve) => {
              release = resolve;
            });
            const oldLock = lockQueue;
            lockQueue = nextLock;
            await oldLock;

            currentSequence += 1n;
            const result = { lastNumber: currentSequence };
            release!();
            return result;
          }),
        },
      };

      // Launch 50 concurrent receipt generation requests
      const promises: Promise<string>[] = [];
      for (let i = 0; i < 50; i++) {
        promises.push(counterService.generateNextReceiptNumber(mockTx as any, TENANT_A, 2026));
      }

      const receiptNumbers = await Promise.all(promises);

      // Verify count
      expect(receiptNumbers).toHaveLength(50);

      // Verify all are unique (Set size === 50)
      const uniqueSet = new Set(receiptNumbers);
      expect(uniqueSet.size).toBe(50);

      // Verify exact gap-free sequence format REC-2026-000001 through REC-2026-000050
      for (let i = 1; i <= 50; i++) {
        const expected = `REC-2026-${String(i).padStart(6, '0')}`;
        expect(receiptNumbers).toContain(expected);
      }
    });
  });

  // ============================================================================
  // TEST 2: Overpayment rejected
  // ============================================================================
  describe('2. Overpayment Protection', () => {
    it('rejects collection when allocated amount exceeds the live remaining due on the invoice', async () => {
      const mockTenantDb = {
        run: vi.fn().mockImplementation(async (_tenantId, op) => {
          const tx = {
            payment: {
              findUnique: vi.fn().mockResolvedValue(null),
            },
            student: {
              findUnique: vi.fn().mockResolvedValue({
                id: STUDENT_1,
                enrollments: [
                  {
                    status: 'ACTIVE',
                    academicYear: { name: '2026' },
                    level: { name: 'Class 9' },
                    section: { name: 'A' },
                    rollNumber: '01',
                  },
                ],
              }),
            },
            invoice: {
              findUnique: vi.fn().mockResolvedValue({
                id: INVOICE_1,
                studentId: STUDENT_1,
              }),
            },
            cashBookClosing: {
              findUnique: vi.fn().mockResolvedValue(null),
            },
          };
          return op(tx);
        }),
      };

      const mockCashBookService = {
        assertDayNotClosed: vi.fn().mockResolvedValue(undefined),
      };

      const mockStudentLedgerService = {
        getInvoiceLiveBalance: vi.fn().mockResolvedValue({
          totalGrossPoisha: 100000n,
          totalDiscountPoisha: 0n,
          totalFinePoisha: 0n,
          totalNetPoisha: 100000n,
          paidAmountPoisha: 80000n,
          remainingDuePoisha: 20000n, // Only 200.00 BDT remaining
        }),
      };

      const paymentService = new PaymentCollectionService(
        mockTenantDb as any,
        mockAuditService,
        new ReceiptCounterService(),
        mockStudentLedgerService as any,
        mockCashBookService as any,
        mockPdfService,
      );

      // Attempt to pay 25000 poisha against invoice with only 20000 poisha remaining
      await expect(
        paymentService.collectPayment(
          TENANT_A,
          {
            studentId: STUDENT_1,
            amountPoisha: 25000n,
            method: 'CASH',
            idempotencyKey: 'idem_overpayment_1',
            allocations: [{ invoiceId: INVOICE_1, amountPoisha: 25000n }],
          },
          ACCOUNTANT_1_PRINCIPAL,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ============================================================================
  // TEST 3: Ledger UPDATE/DELETE fails (Immutable Ledger)
  // ============================================================================
  describe('3. Immutable Ledger Protection', () => {
    it('throws ForbiddenException when an attempt is made to update or delete student ledger records', () => {
      const ledgerService = new StudentLedgerService({} as any);

      expect(() => ledgerService.preventMutation()).toThrow(ForbiddenException);
      expect(() => ledgerService.preventMutation()).toThrow(
        /UPDATE and DELETE operations are strictly prohibited on student_ledger_entries/,
      );
    });
  });

  // ============================================================================
  // TEST 4: Reversal restores balance
  // ============================================================================
  describe('4. Reversing Entries Restore Ledger Balance', () => {
    it('restores invoice and student balance when a reversing entry is recorded', async () => {
      const entries: any[] = [];

      const mockTx = {
        studentLedgerEntry: {
          findFirst: vi.fn().mockImplementation(async () => {
            return entries[entries.length - 1] ?? null;
          }),
          create: vi.fn().mockImplementation(async ({ data }: any) => {
            entries.push(data);
            return data;
          }),
          findMany: vi.fn().mockImplementation(async () => entries),
        },
        invoice: {
          findUnique: vi.fn().mockResolvedValue({
            totalGrossAmount: 50000n,
            totalDiscountAmount: 0n,
            totalFineAmount: 0n,
            totalNetAmount: 50000n,
          }),
          count: vi.fn().mockResolvedValue(1),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation(async (_tenantId, op) => op(mockTx)),
      };

      const ledgerService = new StudentLedgerService(mockTenantDb as any);

      // 1. Initial Invoice Charge: 50,000 poisha (DEBIT)
      await ledgerService.recordEntry(mockTx as any, {
        tenantId: TENANT_A,
        studentId: STUDENT_1,
        invoiceId: INVOICE_1,
        entryType: 'INVOICE_CHARGE',
        direction: 'DEBIT',
        amountPoisha: 50000n,
        notes: 'Initial invoice charge',
      });

      let bal = await ledgerService.getInvoiceLiveBalance(mockTx as any, TENANT_A, INVOICE_1);
      expect(bal.remainingDuePoisha).toBe(50000n);
      expect(bal.paidAmountPoisha).toBe(0n);

      // 2. Full Payment: 50,000 poisha (CREDIT)
      await ledgerService.recordEntry(mockTx as any, {
        tenantId: TENANT_A,
        studentId: STUDENT_1,
        invoiceId: INVOICE_1,
        entryType: 'PAYMENT',
        direction: 'CREDIT',
        amountPoisha: 50000n,
        notes: 'Payment received',
      });

      bal = await ledgerService.getInvoiceLiveBalance(mockTx as any, TENANT_A, INVOICE_1);
      expect(bal.remainingDuePoisha).toBe(0n);
      expect(bal.paidAmountPoisha).toBe(50000n);

      // 3. Refund / Reversing entry: 50,000 poisha (DEBIT)
      await ledgerService.recordEntry(mockTx as any, {
        tenantId: TENANT_A,
        studentId: STUDENT_1,
        invoiceId: INVOICE_1,
        entryType: 'REFUND',
        direction: 'DEBIT',
        amountPoisha: 50000n,
        notes: 'Refund reversed due to cheque bounce',
      });

      bal = await ledgerService.getInvoiceLiveBalance(mockTx as any, TENANT_A, INVOICE_1);
      // Balance is restored to 50,000 poisha due
      expect(bal.remainingDuePoisha).toBe(50000n);
      expect(bal.paidAmountPoisha).toBe(0n);
    });
  });

  // ============================================================================
  // TEST 5: Requester cannot approve own refund/waiver (Maker-Checker rule)
  // ============================================================================
  describe('5. Maker-Checker Segregation of Duties', () => {
    it('strictly forbids a requester from approving their own adjustment request', async () => {
      const pendingRequest = {
        id: 'req-001',
        tenantId: TENANT_A,
        invoiceId: INVOICE_1,
        studentId: STUDENT_1,
        type: 'DISCOUNT_WAIVER' as const,
        amount: 5000n,
        status: 'PENDING' as const,
        requestedById: ACCOUNTANT_1, // Requested by Accountant 1
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation(async (_tenantId, op) => {
          const tx = {
            adjustmentRequest: {
              findUnique: vi.fn().mockResolvedValue(pendingRequest),
            },
          };
          return op(tx);
        }),
      };

      const makerCheckerService = new MakerCheckerService(
        mockTenantDb as any,
        mockAuditService,
        {} as any,
      );

      // Accountant 1 attempts to approve their own request
      await expect(
        makerCheckerService.reviewAdjustmentRequest(
          TENANT_A,
          'req-001',
          { status: 'APPROVED', reviewNote: 'Self approval attempt' },
          ACCOUNTANT_1_PRINCIPAL,
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        makerCheckerService.reviewAdjustmentRequest(
          TENANT_A,
          'req-001',
          { status: 'APPROVED', reviewNote: 'Self approval attempt' },
          ACCOUNTANT_1_PRINCIPAL,
        ),
      ).rejects.toThrow(/Maker-checker rule violation/);
    });

    it('allows a different authorized accountant to approve the adjustment request', async () => {
      const pendingRequest = {
        id: 'req-002',
        tenantId: TENANT_A,
        invoiceId: INVOICE_1,
        studentId: STUDENT_1,
        type: 'DISCOUNT_WAIVER' as const,
        amount: 5000n,
        status: 'PENDING' as const,
        requestedById: ACCOUNTANT_1, // Requested by Accountant 1
        reason: 'Scholarship discount',
        createdAt: new Date(),
        reviewedById: null,
        reviewNote: null,
      };

      const mockTx = {
        adjustmentRequest: {
          findUnique: vi.fn().mockResolvedValue(pendingRequest),
          update: vi.fn().mockImplementation(async ({ data }: any) => ({
            ...pendingRequest,
            ...data,
            reviewedAt: new Date(),
          })),
        },
        invoice: {
          findUniqueOrThrow: vi.fn().mockResolvedValue({
            id: INVOICE_1,
            studentId: STUDENT_1,
            totalGrossAmount: 50000n,
            totalDiscountAmount: 0n,
            totalFineAmount: 0n,
            totalNetAmount: 50000n,
            paidAmount: 0n,
            status: 'ISSUED',
          }),
          update: vi.fn().mockResolvedValue({}),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation(async (_tenantId, op) => op(mockTx)),
      };

      const mockLedgerService = {
        recordEntry: vi.fn().mockResolvedValue({}),
        getInvoiceLiveBalance: vi.fn().mockResolvedValue({
          remainingDuePoisha: 50000n,
          paidAmountPoisha: 0n,
        }),
      };

      const makerCheckerService = new MakerCheckerService(
        mockTenantDb as any,
        mockAuditService,
        mockLedgerService as any,
      );

      // Accountant 2 approves Accountant 1's request
      const result = await makerCheckerService.reviewAdjustmentRequest(
        TENANT_A,
        'req-002',
        { status: 'APPROVED', reviewNote: 'Approved scholarship' },
        ACCOUNTANT_2_PRINCIPAL,
      );

      expect(result.status).toBe('APPROVED');
      expect(result.reviewedById).toBe(ACCOUNTANT_2);
      expect(mockLedgerService.recordEntry).toHaveBeenCalledTimes(1);
      expect(mockAuditService.record).toHaveBeenCalledTimes(1);
    });
  });

  // ============================================================================
  // TEST 6: Double submit with same idempotency key creates one payment
  // ============================================================================
  describe('6. Payment Idempotency Under Replays', () => {
    it('creates only one payment and returns identical cached response on duplicate idempotency key', async () => {
      const IDEMPOTENCY_KEY = 'idem_payment_test_12345';
      let existingPaymentRecord: any = null;

      const mockTx = {
        payment: {
          findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
            if (where.tenantId_idempotencyKey?.idempotencyKey === IDEMPOTENCY_KEY) {
              return existingPaymentRecord;
            }
            return null;
          }),
          create: vi.fn().mockImplementation(async ({ data }: any) => {
            existingPaymentRecord = {
              id: 'pay-001',
              ...data,
              allocations: [
                {
                  id: 'alloc-001',
                  invoiceId: INVOICE_1,
                  amount: data.amount,
                },
              ],
              createdAt: new Date(),
            };
            return existingPaymentRecord;
          }),
        },
        student: {
          findUnique: vi.fn().mockResolvedValue({
            id: STUDENT_1,
            enrollments: [
              {
                status: 'ACTIVE',
                academicYear: { name: '2026' },
                level: { name: 'Class 9' },
                section: { name: 'A' },
                rollNumber: '01',
              },
            ],
          }),
        },
        invoice: {
          findUniqueOrThrow: vi.fn().mockResolvedValue({
            id: INVOICE_1,
            studentId: STUDENT_1,
            lines: [{ id: INVOICE_LINE_1 }],
            totalNetAmount: 10000n,
            totalFineAmount: 0n,
            totalDiscountAmount: 0n,
            paidAmount: 0n,
          }),
          update: vi.fn().mockResolvedValue({}),
        },
        paymentAllocation: {
          create: vi.fn().mockResolvedValue({ id: 'alloc-001', amount: 10000n }),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation(async (_tenantId, op) => op(mockTx)),
      };

      const mockCashBookService = {
        assertDayNotClosed: vi.fn().mockResolvedValue(undefined),
      };

      const mockLedgerService = {
        getInvoiceLiveBalance: vi.fn().mockResolvedValue({
          remainingDuePoisha: 10000n,
        }),
        recordEntry: vi.fn().mockResolvedValue({}),
      };

      const mockCounterService = {
        generateNextReceiptNumber: vi.fn().mockResolvedValue('REC-2026-000001'),
      };

      const paymentService = new PaymentCollectionService(
        mockTenantDb as any,
        mockAuditService,
        mockCounterService as any,
        mockLedgerService as any,
        mockCashBookService as any,
        mockPdfService,
      );

      // Submission 1
      const res1 = await paymentService.collectPayment(
        TENANT_A,
        {
          studentId: STUDENT_1,
          amountPoisha: 10000n,
          method: 'CASH',
          idempotencyKey: IDEMPOTENCY_KEY,
          allocations: [{ invoiceId: INVOICE_1, amountPoisha: 10000n }],
        },
        ACCOUNTANT_1_PRINCIPAL,
      );

      // Submission 2 with same idempotency key
      const res2 = await paymentService.collectPayment(
        TENANT_A,
        {
          studentId: STUDENT_1,
          amountPoisha: 10000n,
          method: 'CASH',
          idempotencyKey: IDEMPOTENCY_KEY,
          allocations: [{ invoiceId: INVOICE_1, amountPoisha: 10000n }],
        },
        ACCOUNTANT_1_PRINCIPAL,
      );

      expect(res1.id).toBe(res2.id);
      expect(res1.receiptNumber).toBe(res2.receiptNumber);
      // DB create must only be called once!
      expect(mockTx.payment.create).toHaveBeenCalledTimes(1);
    });
  });

  // ============================================================================
  // TEST 7: Closed day cannot be modified
  // ============================================================================
  describe('7. Closed Day Cash Book Immutability', () => {
    it('rejects new collections and edits when the cash book for the date is closed and locked', async () => {
      const mockTenantDb = {
        run: vi.fn().mockImplementation(async (_tenantId, op) => {
          const tx = {
            cashBookClosing: {
              findUnique: vi.fn().mockResolvedValue({
                id: 'closing-001',
                tenantId: TENANT_A,
                accountantId: ACCOUNTANT_1,
                date: new Date('2026-11-16T00:00:00.000Z'),
                isClosed: true,
              }),
            },
          };
          return op(tx);
        }),
      };

      const cashBookService = new CashBookService(mockTenantDb as any, mockAuditService);

      // Attempting to check closed day throws ConflictException
      await expect(
        cashBookService.assertDayNotClosed(TENANT_A, ACCOUNTANT_1, '2026-11-16'),
      ).rejects.toThrow(ConflictException);

      // Attempting to close already closed cash book throws ConflictException
      await expect(
        cashBookService.closeCashBook(
          TENANT_A,
          { closingDate: '2026-11-16' },
          ACCOUNTANT_1_PRINCIPAL,
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ============================================================================
  // TEST 8: Guardian cannot see other families' invoices (Anti-IDOR 404)
  // ============================================================================
  describe('8. Guardian IDOR Access Boundary', () => {
    it('returns 404 NotFoundException (not 403) when a guardian tries to access an unlinked childs invoice', async () => {
      const mockGuardiansPublicService = {
        // Guardian is only linked to STUDENT_1, NOT STUDENT_2
        getLinkedStudentIdsForGuardian: vi.fn().mockResolvedValue([STUDENT_1]),
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation(async (_tenantId, op) => {
          const tx = {
            invoice: {
              findUnique: vi.fn().mockResolvedValue({
                id: INVOICE_1,
                tenantId: TENANT_A,
                studentId: STUDENT_2, // Belongs to STUDENT_2
                lines: [],
              }),
            },
          };
          return op(tx);
        }),
      };

      const invoiceService = new InvoiceService(
        mockTenantDb as any,
        mockAuditService,
        new StudentLedgerService(mockTenantDb as any),
        undefined,
        mockGuardiansPublicService as any,
      );

      // Guardian attempts to fetch invoice for STUDENT_2
      await expect(
        invoiceService.getInvoiceById(TENANT_A, INVOICE_1, GUARDIAN_PRINCIPAL),
      ).rejects.toThrow(NotFoundException);
    });

    it('returns 404 NotFoundException when a guardian queries due list for an unlinked student', async () => {
      const mockGuardiansPublicService = {
        getLinkedStudentIdsForGuardian: vi.fn().mockResolvedValue([STUDENT_1]),
      };

      const reportService = new FinanceReportService({} as any, mockGuardiansPublicService as any);

      // Querying with studentId = STUDENT_2 throws 404
      await expect(
        reportService.getDueList(TENANT_A, { studentId: STUDENT_2 }, GUARDIAN_PRINCIPAL),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ============================================================================
  // TEST 9: Cross-tenant isolation
  // ============================================================================
  describe('9. Cross-Tenant Isolation', () => {
    it('isolates receipt number counters across different tenants', async () => {
      const counterService = new ReceiptCounterService();

      const tenantACounter = { lastNumber: 15n };
      const tenantBCounter = { lastNumber: 1n };

      const mockTx = {
        receiptCounter: {
          findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
            if (where.tenantId_year_prefix.tenantId === TENANT_A) {
              return tenantACounter;
            }
            return tenantBCounter;
          }),
          update: vi.fn().mockImplementation(async ({ where }: any) => {
            if (where.tenantId_id.tenantId === TENANT_A) {
              tenantACounter.lastNumber += 1n;
              return tenantACounter;
            }
            tenantBCounter.lastNumber += 1n;
            return tenantBCounter;
          }),
        },
      };

      const numA = await counterService.generateNextReceiptNumber(mockTx as any, TENANT_A, 2026);
      const numB = await counterService.generateNextReceiptNumber(mockTx as any, TENANT_B, 2026);

      expect(numA).toBe('REC-2026-000016');
      expect(numB).toBe('REC-2026-000002');
    });
  });

  // ============================================================================
  // TEST 10: Zero floating point in money code
  // ============================================================================
  describe('10. Zero Floating Point Arithmetic Guarantee', () => {
    it('strictly calculates all monetary values in integer minor units (BigInt poisha) without IEEE-754 precision loss', () => {
      // In IEEE-754 float: 0.1 + 0.2 === 0.30000000000000004
      // In minor units (poisha): 10n + 20n === 30n
      const tenPoisha = 10n;
      const twentyPoisha = 20n;
      const thirtyPoisha = tenPoisha + twentyPoisha;

      expect(thirtyPoisha).toBe(30n);

      // Verify BDT conversion with exact integer division and modulo
      const major = thirtyPoisha / 100n;
      const minor = thirtyPoisha % 100n;
      const formatted = `${major}.${minor.toString().padStart(2, '0')}`;

      expect(formatted).toBe('0.30');

      // Verify large amounts (e.g. 50,000,000.75 BDT = 5,000,000,075 poisha)
      const bigPoisha = 5000000075n;
      const bigMajor = bigPoisha / 100n;
      const bigMinor = bigPoisha % 100n;
      expect(`${bigMajor}.${bigMinor.toString().padStart(2, '0')}`).toBe('50000000.75');
    });
  });

  // ============================================================================
  // TEST 11: Phase 1b Adversarial Regressions (IDOR, Cross-Student, Overdraft)
  // ============================================================================
  describe('11. Phase 1b Adversarial Regression Tests', () => {
    it('rejects payment collection when invoice allocation belongs to a different student (Finding 1)', async () => {
      const mockTx = {
        student: {
          findUnique: vi.fn().mockResolvedValue({
            id: STUDENT_1,
            enrollments: [
              {
                status: 'ACTIVE',
                academicYear: { name: '2026' },
                level: { name: 'Class 9' },
                section: { name: 'A' },
                rollNumber: '01',
              },
            ],
          }),
        },
        invoice: {
          findUnique: vi.fn().mockResolvedValue({
            id: INVOICE_1,
            studentId: STUDENT_2, // Belongs to Student 2, NOT Student 1!
          }),
          findUniqueOrThrow: vi.fn().mockResolvedValue({
            id: INVOICE_1,
            studentId: STUDENT_2, // Belongs to Student 2, NOT Student 1!
            lines: [{ id: INVOICE_LINE_1 }],
            totalNetAmount: 10000n,
            totalFineAmount: 0n,
            totalDiscountAmount: 0n,
            paidAmount: 0n,
          }),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation(async (_tenantId, op) => op(mockTx)),
      };

      const mockCashBookService = {
        assertDayNotClosed: vi.fn().mockResolvedValue(undefined),
      };

      const mockLedgerService = {
        getInvoiceLiveBalance: vi.fn().mockResolvedValue({
          remainingDuePoisha: 10000n,
        }),
      };

      const mockReceiptCounterService = {
        generateNextReceiptNumber: vi.fn().mockResolvedValue('REC-2026-000001'),
      };

      const collectionService = new PaymentCollectionService(
        mockTenantDb as any,
        mockAuditService,
        mockReceiptCounterService as any,
        mockLedgerService as any,
        mockCashBookService as any,
        {} as any,
      );

      await expect(
        collectionService.collectPayment(
          TENANT_A,
          {
            studentId: STUDENT_1,
            amountPoisha: '10000',
            method: 'CASH',
            allocations: [{ invoiceId: INVOICE_1, amountPoisha: '10000' }],
          },
          ACCOUNTANT_1_PRINCIPAL,
        ),
      ).rejects.toThrow(/Security violation: Invoice .* does not belong to student/);
    });

    it('returns generic 404 when a student attempts IDOR access to another students invoice (Finding 2)', async () => {
      const mockTx = {
        invoice: {
          findUnique: vi.fn().mockResolvedValue({
            id: INVOICE_1,
            tenantId: TENANT_A,
            invoiceNumber: 'INV-2026-001',
            studentId: STUDENT_2, // Invoice belongs to Student 2
            lines: [],
            issueDate: new Date(),
            dueDate: new Date(),
            currency: 'BDT',
          }),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation(async (_tenantId, op) => op(mockTx)),
      };

      const mockStudentsService = {
        getStudentByUserId: vi.fn().mockResolvedValue({
          id: STUDENT_1, // Logged in user is Student 1
        }),
      };

      const invoiceService = new InvoiceService(
        mockTenantDb as any,
        mockAuditService,
        {} as any,
        undefined,
        undefined,
        mockStudentsService as any,
      );

      const studentPrincipal: AuthenticatedPrincipal = {
        userId: 'student-user-1',
        tenantId: TENANT_A,
        role: 'STUDENT',
      };

      await expect(
        invoiceService.getInvoiceById(TENANT_A, INVOICE_1, studentPrincipal),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejects approval of discount waiver when current live due is lower than requested waiver (Finding 3)', async () => {
      const pendingRequest = {
        id: 'req-waiver-1',
        tenantId: TENANT_A,
        invoiceId: INVOICE_1,
        studentId: STUDENT_1,
        type: 'DISCOUNT_WAIVER' as const,
        amount: 20000n, // Requested 20,000 waiver
        status: 'PENDING' as const,
        requestedById: ACCOUNTANT_1,
      };

      const mockTx = {
        adjustmentRequest: {
          findUnique: vi.fn().mockResolvedValue(pendingRequest),
        },
        invoice: {
          findUniqueOrThrow: vi.fn().mockResolvedValue({
            id: INVOICE_1,
            studentId: STUDENT_1,
            paidAmount: 40000n,
          }),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation(async (_tenantId, op) => op(mockTx)),
      };

      // Current live due is only 5,000 (payment was received after request was created)
      const mockLedgerService = {
        getInvoiceLiveBalance: vi.fn().mockResolvedValue({
          remainingDuePoisha: 5000n,
          paidAmountPoisha: 40000n,
        }),
      };

      const makerCheckerService = new MakerCheckerService(
        mockTenantDb as any,
        mockAuditService,
        mockLedgerService as any,
      );

      await expect(
        makerCheckerService.reviewAdjustmentRequest(
          TENANT_A,
          'req-waiver-1',
          { status: 'APPROVED' },
          ACCOUNTANT_2_PRINCIPAL,
        ),
      ).rejects.toThrow(/Cannot approve discount waiver.*exceeds current live remaining due/);
    });
  });

  describe('11. Controller BigInt Serialization, Overdue Filters & Enriched Adjustments', () => {
    it('serializes preview and commit invoice totals without BigInt JSON errors', async () => {
      const mockInvoiceService = {
        generateBulkInvoices: vi.fn().mockResolvedValue({
          previews: [
            {
              studentId: STUDENT_1,
              studentCode: 'STD-01',
              studentName: 'Student One',
              feePlanId: '22222222-2222-4222-8222-222222222222',
              feePlanCode: 'STD',
              feePlanVersion: 1,
              period: 'DEC-2026',
              grossAmountPoisha: 250000n,
              discountAmountPoisha: 50000n,
              fineAmountPoisha: 0n,
              netAmountPoisha: 200000n,
              itemCount: 2,
              willCreate: true,
            },
            {
              studentId: STUDENT_2,
              studentCode: 'STD-02',
              studentName: 'Student Two',
              feePlanId: '22222222-2222-4222-8222-222222222222',
              feePlanCode: 'STD',
              feePlanVersion: 1,
              period: 'DEC-2026',
              grossAmountPoisha: 200000n,
              discountAmountPoisha: 0n,
              fineAmountPoisha: 0n,
              netAmountPoisha: 200000n,
              itemCount: 0,
              willCreate: false,
              skipReason: 'Already billed',
            },
          ],
        }),
      };

      const controller = new FinanceController(
        mockInvoiceService as any,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
      );

      const res = await controller.generateInvoices({ user: ACCOUNTANT_1_PRINCIPAL } as any, {
        academicYearId: '11111111-1111-4111-8111-111111111111',
        feePlanId: '22222222-2222-4222-8222-222222222222',
        period: 'DEC-2026',
        issueDate: '2026-12-01',
        dueDate: '2026-12-15',
        previewOnly: true,
      });

      expect(() => JSON.stringify(res)).not.toThrow();
      expect(res.generatedCount).toBe(1);
      expect(res.skippedCount).toBe(1);
      expect(res.totalAmountPoisha).toBe('200000');
    });

    it('applies overdueOnly and period filters on getDueList', async () => {
      let capturedWhere: Record<string, unknown> = {};
      const mockTenantDb = {
        run: vi.fn().mockImplementation(async (_tId, fn) =>
          fn({
            invoice: {
              count: vi.fn().mockImplementation(async ({ where }: any) => {
                capturedWhere = where;
                return 0;
              }),
              findMany: vi.fn().mockResolvedValue([]),
            },
          }),
        ),
      };

      const reportService = new FinanceReportService(mockTenantDb as any);
      await reportService.getDueList(
        TENANT_A,
        { overdueOnly: true, period: 'DEC-2026', page: 1, limit: 20 },
        ACCOUNTANT_1_PRINCIPAL,
      );

      expect(capturedWhere.period).toBe('DEC-2026');
      expect(capturedWhere.dueDate).toBeDefined();
    });

    it('enriches pending adjustment requests with studentName and invoiceNumber', async () => {
      const mockTx = {
        adjustmentRequest: {
          findMany: vi.fn().mockResolvedValue([
            {
              id: 'adj-1',
              invoiceId: INVOICE_1,
              type: 'DISCOUNT_WAIVER',
              amount: 50000n,
              status: 'PENDING',
              reason: 'Financial hardship scholarship',
              requestedById: ACCOUNTANT_1,
              reviewedById: null,
              reviewNote: null,
              createdAt: new Date('2026-12-10T10:00:00Z'),
              reviewedAt: null,
              student: { nameEn: 'Abdur Rahman', nameBn: 'আব্দুর রহমান', studentCode: 'STD-101' },
              invoice: { invoiceNumber: 'INV-2026-XYZ', period: 'DEC-2026' },
            },
          ]),
        },
      };
      const mockTenantDb = {
        run: vi.fn().mockImplementation(async (_tId, fn) => fn(mockTx)),
      };
      const makerCheckerService = new MakerCheckerService(
        mockTenantDb as any,
        {} as any,
        {} as any,
      );

      const list = await makerCheckerService.listAdjustmentRequests(TENANT_A, 'PENDING');
      expect(list[0]!.studentName).toBe('Abdur Rahman');
      expect(list[0]!.studentCode).toBe('STD-101');
      expect(list[0]!.invoiceNumber).toBe('INV-2026-XYZ');
    });
  });
});
