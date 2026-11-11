import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { FinanceService } from './finance.service.js';

describe('Phase 7: Finance, Fee Collection & Accounting Unit Tests', () => {
  let prismaMock: any;
  let financeService: FinanceService;

  beforeEach(() => {
    prismaMock = {
      raw: {
        feeHead: {
          findFirst: vi.fn(),
          create: vi.fn(),
          findMany: vi.fn(),
        },
        feeStructure: {
          create: vi.fn(),
          findMany: vi.fn(),
        },
        feeWaiver: {
          create: vi.fn(),
          findMany: vi.fn(),
        },
        feeInvoice: {
          create: vi.fn(),
          findFirst: vi.fn(),
          findUnique: vi.fn(),
          findMany: vi.fn(),
          update: vi.fn(),
        },
        feePayment: {
          create: vi.fn(),
          findFirst: vi.fn(),
        },
        accountHead: {
          findFirst: vi.fn(),
          findUnique: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
        },
        accountingVoucher: {
          create: vi.fn(),
        },
        studentEnrollment: {
          findMany: vi.fn(),
        },
        $transaction: vi.fn((callback) => callback(prismaMock.raw)),
      },
    };

    financeService = new FinanceService(prismaMock as any);
  });

  describe('Automated Monthly Invoice Generation with Waivers', () => {
    it('generates invoices applying percentage waiver to monthly fee', async () => {
      // 1 student enrolled
      prismaMock.raw.studentEnrollment.findMany.mockResolvedValue([
        { studentId: 'stu-1' },
      ]);

      // Fee structure: Tuition fee 1000 BDT
      prismaMock.raw.feeStructure.findMany.mockResolvedValue([
        {
          feeHeadId: 'head-tuition',
          amount: 1000,
          frequency: 'MONTHLY',
          dueDateDay: 10,
          feeHead: { name: 'Tuition Fee' },
        },
      ]);

      // Student 1 has 50% waiver on tuition
      prismaMock.raw.feeWaiver.findMany.mockResolvedValue([
        {
          studentId: 'stu-1',
          feeHeadId: 'head-tuition',
          type: 'PERCENTAGE',
          value: 50,
        },
      ]);

      prismaMock.raw.feeInvoice.findFirst.mockResolvedValue(null);
      prismaMock.raw.feeInvoice.create.mockResolvedValue({ id: 'inv-1' });

      const res = await financeService.generateMonthlyInvoices('school-1', {
        sessionId: 'session-2026',
        classId: 'class-6',
        month: 3,
        year: 2026,
      });

      expect(res.success).toBe(true);
      expect(res.createdCount).toBe(1);
      expect(prismaMock.raw.feeInvoice.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            subtotal: 1000,
            waiverTotal: 500,
            totalAmount: 500, // 1000 - 500
            dueAmount: 500,
            status: 'UNPAID',
          }),
        }),
      );
    });

    it('skips student if an invoice for the month/year already exists', async () => {
      prismaMock.raw.studentEnrollment.findMany.mockResolvedValue([{ studentId: 'stu-1' }]);
      prismaMock.raw.feeStructure.findMany.mockResolvedValue([
        { feeHeadId: 'head-tuition', amount: 1000, frequency: 'MONTHLY', dueDateDay: 10 },
      ]);
      prismaMock.raw.feeWaiver.findMany.mockResolvedValue([]);

      // Existing invoice found
      prismaMock.raw.feeInvoice.findFirst.mockResolvedValue({ id: 'inv-existing' });

      const res = await financeService.generateMonthlyInvoices('school-1', {
        sessionId: 'session-2026',
        classId: 'class-6',
        month: 3,
        year: 2026,
      });

      expect(res.createdCount).toBe(0);
      expect(res.skippedCount).toBe(1);
      expect(prismaMock.raw.feeInvoice.create).not.toHaveBeenCalled();
    });
  });

  describe('Automated Late Fine Adder', () => {
    it('applies late fine to overdue invoices', async () => {
      prismaMock.raw.feeInvoice.findMany.mockResolvedValue([
        { id: 'inv-1', totalAmount: 1000, dueAmount: 1000 },
        { id: 'inv-2', totalAmount: 800, dueAmount: 400 },
      ]);
      prismaMock.raw.feeInvoice.update.mockResolvedValue({});

      const res = await financeService.applyLateFine('school-1', {
        sessionId: 'session-2026',
        classId: 'class-6',
        month: 3,
        year: 2026,
        fineAmount: 50,
      });

      expect(res.success).toBe(true);
      expect(res.appliedCount).toBe(2);
      expect(prismaMock.raw.feeInvoice.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'inv-1' },
          data: expect.objectContaining({
            fineAmount: 50,
            totalAmount: 1050,
            dueAmount: 1050,
          }),
        }),
      );
    });
  });

  describe('Counter POS Payment Collection & Auto Ledger Posting', () => {
    it('collects partial fee payment, updates invoice, and auto-posts double-entry credit voucher', async () => {
      const invoice = {
        id: 'inv-1',
        schoolId: 'school-1',
        title: 'Tuition Fee - March 2026',
        paidAmount: 0,
        dueAmount: 1000,
        totalAmount: 1000,
        student: { firstName: 'Sadman', lastName: 'Sakib', studentId: 'STD-001' },
      };

      prismaMock.raw.feeInvoice.findFirst.mockResolvedValue(invoice);
      prismaMock.raw.feePayment.create.mockResolvedValue({ id: 'pay-1', paidAt: new Date() });
      prismaMock.raw.feeInvoice.update.mockResolvedValue({});

      // Mock account heads for auto-posting
      prismaMock.raw.accountHead.findFirst
        .mockResolvedValueOnce({ id: 'acc-cash', code: '1001', name: 'Cash in Hand', balance: 0 })
        .mockResolvedValueOnce({ id: 'acc-income', code: '4001', name: 'Tuition Fee Income', balance: 0 });

      prismaMock.raw.accountingVoucher.create.mockResolvedValue({ id: 'vch-1' });
      prismaMock.raw.accountHead.update.mockResolvedValue({});

      const res = await financeService.collectPayment('school-1', 'accountant-1', {
        invoiceId: 'inv-1',
        amount: 600,
        paymentMethod: 'CASH',
      });

      expect(res.success).toBe(true);
      expect(res.amountPaid).toBe(600);
      expect(res.remainingDue).toBe(400);
      expect(res.status).toBe('PARTIALLY_PAID');
      expect(res.receiptNo).toContain('RCP-');

      // Verify invoice update
      expect(prismaMock.raw.feeInvoice.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            paidAmount: 600,
            dueAmount: 400,
            status: 'PARTIALLY_PAID',
          }),
        }),
      );

      // Verify auto-posted accounting voucher
      expect(prismaMock.raw.accountingVoucher.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: 'CREDIT',
            totalAmount: 600,
          }),
        }),
      );
    });

    it('throws BadRequestException if payment amount exceeds due amount', async () => {
      prismaMock.raw.feeInvoice.findFirst.mockResolvedValue({
        id: 'inv-1',
        dueAmount: 500,
        student: { firstName: 'Test', lastName: 'User', studentId: 'STD-1' },
      });

      await expect(
        financeService.collectPayment('school-1', 'accountant-1', {
          invoiceId: 'inv-1',
          amount: 600, // Exceeds 500
          paymentMethod: 'CASH',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Double-Entry Accounting & Balancing Engine', () => {
    it('creates a balanced double-entry voucher and updates account balances', async () => {
      const voucherDto = {
        type: 'JOURNAL' as const,
        date: '2026-03-01',
        narration: 'Office supply purchase',
        entries: [
          { accountHeadId: 'acc-expense', debitAmount: 500, creditAmount: 0 },
          { accountHeadId: 'acc-cash', debitAmount: 0, creditAmount: 500 },
        ],
      };

      prismaMock.raw.accountingVoucher.create.mockResolvedValue({ id: 'vch-1' });

      prismaMock.raw.accountHead.findUnique
        .mockResolvedValueOnce({ id: 'acc-expense', type: 'EXPENSE', balance: 0 })
        .mockResolvedValueOnce({ id: 'acc-cash', type: 'ASSET', balance: 1000 });

      prismaMock.raw.accountHead.update.mockResolvedValue({});

      const voucher = await financeService.createVoucher('school-1', 'user-1', voucherDto);

      expect(voucher.id).toBe('vch-1');
      expect(prismaMock.raw.accountingVoucher.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            totalAmount: 500,
            status: 'POSTED',
          }),
        }),
      );

      // Expense debit: balance increment 500
      expect(prismaMock.raw.accountHead.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'acc-expense' },
          data: { balance: { increment: 500 } },
        }),
      );

      // Asset credit: balance decrement 500 (-500)
      expect(prismaMock.raw.accountHead.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'acc-cash' },
          data: { balance: { increment: -500 } },
        }),
      );
    });

    it('rejects an unbalanced voucher where Total Debit !== Total Credit', async () => {
      const unbalancedDto = {
        type: 'JOURNAL' as const,
        date: '2026-03-01',
        entries: [
          { accountHeadId: 'acc-1', debitAmount: 500, creditAmount: 0 },
          { accountHeadId: 'acc-2', debitAmount: 0, creditAmount: 400 }, // Unbalanced by 100
        ],
      };

      await expect(
        financeService.createVoucher('school-1', 'user-1', unbalancedDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('generates balance sheet and verifies balancing equation Assets === Liabilities + Equity', async () => {
      prismaMock.raw.accountHead.findMany.mockResolvedValue([
        { code: '1001', name: 'Cash', type: 'ASSET', balance: 10000 },
        { code: '1002', name: 'Bank Account', type: 'ASSET', balance: 40000 },
        { code: '2001', name: 'Accounts Payable', type: 'LIABILITY', balance: 15000 },
        { code: '3001', name: 'Retained Earnings', type: 'EQUITY', balance: 35000 },
      ]);

      const sheet = await financeService.getBalanceSheet('school-1');

      expect(sheet.totalAssets).toBe(50000);
      expect(sheet.totalLiabilities).toBe(15000);
      expect(sheet.totalEquity).toBe(35000);
      expect(sheet.isBalanced).toBe(true);
    });
  });
});
