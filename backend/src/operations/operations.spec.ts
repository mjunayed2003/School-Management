import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { OperationsService } from './operations.service.js';

describe('Phase 9: HR, Payroll & Operations Unit Tests', () => {
  let prismaMock: any;
  let operationsService: OperationsService;

  beforeEach(() => {
    prismaMock = {
      raw: {
        staffProfile: {
          create: vi.fn(),
          findUnique: vi.fn(),
          findMany: vi.fn(),
        },
        leaveApplication: {
          create: vi.fn(),
          findFirst: vi.fn(),
          findMany: vi.fn(),
          update: vi.fn(),
        },
        salaryStructure: {
          create: vi.fn(),
          update: vi.fn(),
          findUnique: vi.fn(),
          findMany: vi.fn(),
        },
        payslip: {
          create: vi.fn(),
          findFirst: vi.fn(),
          findUnique: vi.fn(),
          update: vi.fn(),
        },
        transportVehicle: {
          create: vi.fn(),
          findFirst: vi.fn(),
          update: vi.fn(),
        },
        transportRoute: {
          create: vi.fn(),
        },
        studentTransport: {
          create: vi.fn(),
          update: vi.fn(),
          findUnique: vi.fn(),
        },
        libraryBook: {
          create: vi.fn(),
          findFirst: vi.fn(),
          update: vi.fn(),
        },
        bookIssue: {
          create: vi.fn(),
          findFirst: vi.fn(),
          update: vi.fn(),
        },
        canteenWallet: {
          create: vi.fn(),
          findFirst: vi.fn(),
          update: vi.fn(),
        },
        canteenOrder: {
          create: vi.fn(),
        },
        $transaction: vi.fn((callback) => callback(prismaMock.raw)),
      },
    };

    operationsService = new OperationsService(prismaMock as any);
  });

  describe('HR & Leave Application Workflow', () => {
    it('submits a leave application calculating day counts', async () => {
      prismaMock.raw.leaveApplication.create.mockResolvedValue({
        id: 'leave-1',
        schoolId: 'school-1',
        daysCount: 3,
        status: 'PENDING',
      });

      const res = await operationsService.applyLeave('school-1', 'staff-1', {
        leaveType: 'CASUAL',
        startDate: '2026-03-01',
        endDate: '2026-03-03',
        reason: 'Family event',
      });

      expect(res.id).toBe('leave-1');
      expect(prismaMock.raw.leaveApplication.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            daysCount: 3,
            status: 'PENDING',
          }),
        }),
      );
    });

    it('reviews and approves a leave application', async () => {
      prismaMock.raw.leaveApplication.findFirst.mockResolvedValue({
        id: 'leave-1',
        schoolId: 'school-1',
        status: 'PENDING',
      });

      prismaMock.raw.leaveApplication.update.mockResolvedValue({
        id: 'leave-1',
        status: 'APPROVED',
        reviewRemarks: 'Approved with full pay',
      });

      const res = await operationsService.reviewLeave('school-1', 'admin-1', 'leave-1', {
        status: 'APPROVED',
        reviewRemarks: 'Approved with full pay',
      });

      expect(res.status).toBe('APPROVED');
    });
  });

  describe('Payroll & Automated Monthly Payslip Generation', () => {
    it('generates monthly payslips calculating allowances and deductions', async () => {
      // 1 staff with salary structure: Basic 30000, HRA 10000, Med 2000, Conveyance 1000. PF 2000, Tax 1000.
      // Gross = 30000 + 10000 + 2000 + 1000 = 43000.
      // Deductions = 2000 + 1000 = 3000.
      // Net = 43000 - 3000 = 40000.
      prismaMock.raw.salaryStructure.findMany.mockResolvedValue([
        {
          staffId: 'staff-1',
          basicSalary: 30000,
          houseRent: 10000,
          medicalAllowance: 2000,
          conveyance: 1000,
          providentFund: 2000,
          taxDeduction: 1000,
          staff: { status: 'ACTIVE' },
        },
      ]);

      prismaMock.raw.payslip.findUnique.mockResolvedValue(null);
      prismaMock.raw.payslip.create.mockResolvedValue({ id: 'ps-1' });

      const res = await operationsService.generateMonthlyPayslips('school-1', {
        month: 3,
        year: 2026,
      });

      expect(res.success).toBe(true);
      expect(res.generatedCount).toBe(1);
      expect(prismaMock.raw.payslip.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            basicSalary: 30000,
            totalAllowances: 13000,
            totalDeductions: 3000,
            netSalary: 40000,
            status: 'UNPAID',
          }),
        }),
      );
    });

    it('disburses a payslip and sets status to PAID', async () => {
      prismaMock.raw.payslip.findFirst.mockResolvedValue({
        id: 'ps-1',
        schoolId: 'school-1',
        status: 'UNPAID',
      });

      prismaMock.raw.payslip.update.mockResolvedValue({
        id: 'ps-1',
        status: 'PAID',
        paymentMethod: 'BANK_TRANSFER',
      });

      const res = await operationsService.disburseSalary('school-1', 'ps-1', 'BANK_TRANSFER');
      expect(res.status).toBe('PAID');
    });
  });

  describe('Transport Management & Live GPS Tracking', () => {
    it('updates vehicle live GPS location coordinates', async () => {
      prismaMock.raw.transportVehicle.findFirst.mockResolvedValue({
        id: 'bus-1',
        schoolId: 'school-1',
      });

      prismaMock.raw.transportVehicle.update.mockResolvedValue({
        id: 'bus-1',
        currentLat: 23.8103,
        currentLng: 90.4125,
      });

      const res = await operationsService.updateVehicleGps('school-1', {
        vehicleId: 'bus-1',
        lat: 23.8103,
        lng: 90.4125,
      });

      expect(res.currentLat).toBe(23.8103);
      expect(res.currentLng).toBe(90.4125);
    });
  });

  describe('Library Book Circulation & Overdue Fines', () => {
    it('issues a book and decrements available copies', async () => {
      prismaMock.raw.libraryBook.findFirst.mockResolvedValue({
        id: 'book-1',
        schoolId: 'school-1',
        availableCopies: 2,
      });

      prismaMock.raw.libraryBook.update.mockResolvedValue({});
      prismaMock.raw.bookIssue.create.mockResolvedValue({ id: 'issue-1', status: 'ISSUED' });

      const res = await operationsService.issueBook('school-1', {
        bookId: 'book-1',
        studentId: 'stu-1',
        days: 7,
      });

      expect(res.status).toBe('ISSUED');
      expect(prismaMock.raw.libraryBook.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { availableCopies: { decrement: 1 } },
        }),
      );
    });

    it('rejects book issue if no copies are available', async () => {
      prismaMock.raw.libraryBook.findFirst.mockResolvedValue({
        id: 'book-1',
        schoolId: 'school-1',
        availableCopies: 0,
      });

      await expect(
        operationsService.issueBook('school-1', {
          bookId: 'book-1',
          studentId: 'stu-1',
          days: 7,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('returns an overdue book and calculates overdue fine', async () => {
      // Due date was 3 days ago -> Fine = 3 * 5 BDT = 15 BDT
      const overdueDate = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);

      prismaMock.raw.bookIssue.findFirst.mockResolvedValue({
        id: 'issue-1',
        schoolId: 'school-1',
        bookId: 'book-1',
        dueDate: overdueDate,
        status: 'ISSUED',
      });

      prismaMock.raw.libraryBook.update.mockResolvedValue({});
      prismaMock.raw.bookIssue.update.mockResolvedValue({
        id: 'issue-1',
        fineAmount: 15,
        status: 'RETURNED',
      });

      const res = await operationsService.returnBook('school-1', 'issue-1');

      expect(res.status).toBe('RETURNED');
      expect(res.fineAmount).toBe(15);
      expect(prismaMock.raw.libraryBook.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { availableCopies: { increment: 1 } },
        }),
      );
    });
  });

  describe('Cashless RFID Canteen POS', () => {
    it('processes canteen order, deducts balance, and generates order number', async () => {
      prismaMock.raw.canteenWallet.findFirst.mockResolvedValue({
        id: 'wallet-1',
        schoolId: 'school-1',
        studentId: 'stu-1',
        rfidCardNumber: 'RFID-1234',
        balance: 500,
        student: { firstName: 'Tahmid', lastName: 'Khan', studentId: 'STD-100' },
      });

      prismaMock.raw.canteenWallet.update.mockResolvedValue({
        id: 'wallet-1',
        balance: 380, // 500 - 120
      });

      prismaMock.raw.canteenOrder.create.mockResolvedValue({
        orderNumber: 'CAN-2026-99999',
      });

      const res = await operationsService.processCanteenOrder('school-1', {
        rfidCardNumber: 'RFID-1234',
        items: [
          { name: 'Chicken Burger', price: 80, qty: 1 },
          { name: 'Fruit Juice', price: 40, qty: 1 },
        ],
      });

      expect(res.success).toBe(true);
      expect(res.totalAmount).toBe(120);
      expect(res.remainingBalance).toBe(380);
      expect(prismaMock.raw.canteenWallet.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { balance: { decrement: 120 } },
        }),
      );
    });

    it('rejects order if wallet balance is insufficient', async () => {
      prismaMock.raw.canteenWallet.findFirst.mockResolvedValue({
        id: 'wallet-1',
        balance: 50,
        student: { firstName: 'Tahmid', lastName: 'Khan' },
      });

      await expect(
        operationsService.processCanteenOrder('school-1', {
          rfidCardNumber: 'RFID-1234',
          items: [{ name: 'Lunch Thali', price: 150, qty: 1 }],
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});

