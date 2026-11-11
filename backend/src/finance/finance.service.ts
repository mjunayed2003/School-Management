import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type {
  CreateFeeHeadDto,
  CreateFeeStructureDto,
  CreateFeeWaiverDto,
  GenerateMonthlyInvoicesDto,
  ApplyLateFineDto,
  CollectFeePaymentDto,
  OnlinePaymentWebhookDto,
  CreateAccountHeadDto,
  CreateAccountingVoucherDto,
} from './schemas/finance.schema.js';

@Injectable()
export class FinanceService {
  constructor(private readonly prisma: PrismaService) {}

  private normalizeDate(dateStr: string): Date {
    const d = new Date(dateStr);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  }

  // ==========================================
  // 1. Fee Heads & Structures
  // ==========================================
  async createFeeHead(schoolId: string, dto: CreateFeeHeadDto) {
    const existing = await this.prisma.raw.feeHead.findFirst({
      where: { schoolId, code: dto.code },
    });
    if (existing) throw new ConflictException(`Fee head with code ${dto.code} already exists`);

    return this.prisma.raw.feeHead.create({
      data: {
        schoolId,
        name: dto.name,
        code: dto.code,
        description: dto.description,
        isRecurring: dto.isRecurring,
      },
    });
  }

  async listFeeHeads(schoolId: string) {
    return this.prisma.raw.feeHead.findMany({
      where: { schoolId },
      orderBy: { name: 'asc' },
    });
  }

  async createFeeStructure(schoolId: string, dto: CreateFeeStructureDto) {
    return this.prisma.raw.feeStructure.create({
      data: {
        schoolId,
        classId: dto.classId,
        feeHeadId: dto.feeHeadId,
        amount: dto.amount,
        frequency: dto.frequency,
        dueDateDay: dto.dueDateDay,
      },
    });
  }

  async listFeeStructures(schoolId: string, classId?: string) {
    const where: any = { schoolId };
    if (classId) where.classId = classId;
    return this.prisma.raw.feeStructure.findMany({
      where,
      include: {
        class: { select: { id: true, name: true } },
        feeHead: { select: { id: true, name: true, code: true } },
      },
    });
  }

  // ==========================================
  // 2. Student Fee Waivers
  // ==========================================
  async createFeeWaiver(schoolId: string, dto: CreateFeeWaiverDto) {
    return this.prisma.raw.feeWaiver.create({
      data: {
        schoolId,
        studentId: dto.studentId,
        feeHeadId: dto.feeHeadId,
        type: dto.type,
        value: dto.value,
        reason: dto.reason,
      },
    });
  }

  async listFeeWaivers(schoolId: string, studentId?: string) {
    const where: any = { schoolId };
    if (studentId) where.studentId = studentId;
    return this.prisma.raw.feeWaiver.findMany({
      where,
      include: {
        student: { select: { id: true, studentId: true, firstName: true, lastName: true } },
        feeHead: { select: { id: true, name: true, code: true } },
      },
    });
  }

  // ==========================================
  // 3. Automated Monthly Invoice Generation
  // ==========================================
  async generateMonthlyInvoices(schoolId: string, dto: GenerateMonthlyInvoicesDto) {
    const enrollments = await this.prisma.raw.studentEnrollment.findMany({
      where: {
        schoolId,
        sessionId: dto.sessionId,
        classId: dto.classId,
        status: 'ACTIVE',
      },
    });

    if (enrollments.length === 0) {
      throw new BadRequestException('No active students found in this class');
    }

    // Get monthly fee structures for this class
    const feeStructures = await this.prisma.raw.feeStructure.findMany({
      where: {
        schoolId,
        classId: dto.classId,
        frequency: 'MONTHLY',
      },
      include: { feeHead: true },
    });

    if (feeStructures.length === 0) {
      throw new BadRequestException('No monthly fee structures configured for this class');
    }

    // Get waivers for all students
    const waivers = await this.prisma.raw.feeWaiver.findMany({
      where: {
        schoolId,
        isActive: true,
        studentId: { in: enrollments.map((e) => e.studentId) },
      },
    });

    // studentId -> feeHeadId -> waiver
    const waiverMap = new Map<string, any>();
    for (const w of waivers) {
      const key = `${w.studentId}_${w.feeHeadId}`;
      waiverMap.set(key, w);
    }

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    const monthName = monthNames[dto.month - 1];
    const defaultDueDay = feeStructures[0]?.dueDateDay ?? 10;
    const dueDate = new Date(Date.UTC(dto.year, dto.month - 1, defaultDueDay));

    let createdCount = 0;
    let skippedCount = 0;

    await this.prisma.raw.$transaction(async (tx) => {
      for (const enr of enrollments) {
        // Check if invoice already exists
        const existing = await tx.feeInvoice.findFirst({
          where: {
            schoolId,
            studentId: enr.studentId,
            sessionId: dto.sessionId,
            classId: dto.classId,
            month: dto.month,
            year: dto.year,
          },
        });

        if (existing) {
          skippedCount++;
          continue;
        }

        let subtotal = 0;
        let totalWaiver = 0;
        const itemsData: any[] = [];

        for (const fs of feeStructures) {
          const rawAmount = Number(fs.amount);
          subtotal += rawAmount;

          const waiver = waiverMap.get(`${enr.studentId}_${fs.feeHeadId}`);
          let itemWaiver = 0;

          if (waiver) {
            if (waiver.type === 'PERCENTAGE') {
              itemWaiver = (rawAmount * Number(waiver.value)) / 100;
            } else {
              itemWaiver = Math.min(rawAmount, Number(waiver.value));
            }
          }

          totalWaiver += itemWaiver;
          const net = Math.max(0, rawAmount - itemWaiver);

          itemsData.push({
            feeHeadId: fs.feeHeadId,
            amount: rawAmount,
            waiverAmount: itemWaiver,
            netAmount: net,
          });
        }

        const netTotal = Math.max(0, subtotal - totalWaiver);
        const invoiceNo = `INV-${dto.year}${String(dto.month).padStart(2, '0')}-${Math.floor(10000 + Math.random() * 90000)}`;

        await tx.feeInvoice.create({
          data: {
            schoolId,
            studentId: enr.studentId,
            sessionId: dto.sessionId,
            classId: dto.classId,
            invoiceNo,
            title: `Tuition Fee - ${monthName} ${dto.year}`,
            month: dto.month,
            year: dto.year,
            subtotal,
            waiverTotal: totalWaiver,
            fineAmount: 0,
            totalAmount: netTotal,
            paidAmount: 0,
            dueAmount: netTotal,
            status: netTotal === 0 ? 'PAID' : 'UNPAID',
            dueDate,
            items: {
              create: itemsData,
            },
          },
        });

        createdCount++;
      }
    });

    return {
      success: true,
      month: monthName,
      year: dto.year,
      createdCount,
      skippedCount,
    };
  }

  // ==========================================
  // 4. Automated Late Fine Adder
  // ==========================================
  async applyLateFine(schoolId: string, dto: ApplyLateFineDto) {
    const overdueInvoices = await this.prisma.raw.feeInvoice.findMany({
      where: {
        schoolId,
        sessionId: dto.sessionId,
        classId: dto.classId,
        month: dto.month,
        year: dto.year,
        status: { in: ['UNPAID', 'PARTIALLY_PAID'] },
        fineAmount: 0,
      },
    });

    let appliedCount = 0;
    await this.prisma.raw.$transaction(async (tx) => {
      for (const inv of overdueInvoices) {
        const fine = dto.fineAmount;
        const newTotal = Number(inv.totalAmount) + fine;
        const newDue = Number(inv.dueAmount) + fine;

        await tx.feeInvoice.update({
          where: { id: inv.id },
          data: {
            fineAmount: fine,
            totalAmount: newTotal,
            dueAmount: newDue,
          },
        });
        appliedCount++;
      }
    });

    return {
      success: true,
      fineAmount: dto.fineAmount,
      appliedCount,
    };
  }

  // ==========================================
  // 5. Counter POS Cash Collection & Money Receipt
  // ==========================================
  async collectPayment(schoolId: string, collectedById: string, dto: CollectFeePaymentDto) {
    const invoice = await this.prisma.raw.feeInvoice.findFirst({
      where: { id: dto.invoiceId, schoolId },
      include: {
        student: { select: { firstName: true, lastName: true, studentId: true } },
      },
    });

    if (!invoice) throw new NotFoundException('Invoice not found');

    const due = Number(invoice.dueAmount);
    if (due <= 0) {
      throw new BadRequestException('This invoice is already fully paid');
    }

    if (dto.amount > due) {
      throw new BadRequestException(
        `Payment amount (${dto.amount}) exceeds outstanding due (${due})`,
      );
    }

    const year = new Date().getFullYear();
    const receiptNo = `RCP-${year}-${Math.floor(10000 + Math.random() * 90000)}`;

    const result = await this.prisma.raw.$transaction(async (tx) => {
      // 1. Record Fee Payment
      const payment = await tx.feePayment.create({
        data: {
          schoolId,
          invoiceId: dto.invoiceId,
          receiptNo,
          amount: dto.amount,
          paymentMethod: dto.paymentMethod ?? 'CASH',
          transactionId: dto.transactionId,
          remarks: dto.remarks,
          collectedById,
        },
      });

      // 2. Update Invoice
      const newPaid = Number(invoice.paidAmount) + dto.amount;
      const newDue = due - dto.amount;
      const newStatus = newDue === 0 ? 'PAID' : 'PARTIALLY_PAID';

      await tx.feeInvoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: newPaid,
          dueAmount: newDue,
          status: newStatus,
          paidAt: newStatus === 'PAID' ? new Date() : invoice.paidAt,
        },
      });

      // 3. Auto-Posting to Double-Entry Ledger
      // Find or create default Cash and Income accounts
      let cashAccount = await tx.accountHead.findFirst({
        where: { schoolId, code: '1001' },
      });
      if (!cashAccount) {
        cashAccount = await tx.accountHead.create({
          data: {
            schoolId,
            code: '1001',
            name: 'Cash in Hand',
            type: 'ASSET',
            balance: 0,
          },
        });
      }

      let incomeAccount = await tx.accountHead.findFirst({
        where: { schoolId, code: '4001' },
      });
      if (!incomeAccount) {
        incomeAccount = await tx.accountHead.create({
          data: {
            schoolId,
            code: '4001',
            name: 'Tuition Fee Income',
            type: 'INCOME',
            balance: 0,
          },
        });
      }

      // Create Credit Voucher (Receipt)
      const voucherNo = `VCH-${year}-${Math.floor(10000 + Math.random() * 90000)}`;
      await tx.accountingVoucher.create({
        data: {
          schoolId,
          voucherNo,
          type: 'CREDIT',
          date: new Date(),
          totalAmount: dto.amount,
          narration: `Tuition fee collection via receipt ${receiptNo}`,
          reference: receiptNo,
          status: 'POSTED',
          createdById: collectedById,
          entries: {
            create: [
              {
                accountHeadId: cashAccount.id,
                debitAmount: dto.amount,
                creditAmount: 0,
                description: `Received ${dto.amount} in cash/gateway`,
              },
              {
                accountHeadId: incomeAccount.id,
                debitAmount: 0,
                creditAmount: dto.amount,
                description: `Credit fee income from student ${invoice.student.studentId}`,
              },
            ],
          },
        },
      });

      // Update account balances
      await tx.accountHead.update({
        where: { id: cashAccount.id },
        data: { balance: { increment: dto.amount } },
      });
      await tx.accountHead.update({
        where: { id: incomeAccount.id },
        data: { balance: { increment: dto.amount } },
      });

      return {
        payment,
        receiptNo,
        newDue,
        newStatus,
      };
    });

    return {
      success: true,
      receiptNo: result.receiptNo,
      studentName: `${invoice.student.firstName} ${invoice.student.lastName}`,
      studentId: invoice.student.studentId,
      invoiceTitle: invoice.title,
      amountPaid: dto.amount,
      remainingDue: result.newDue,
      status: result.newStatus,
      paymentMethod: dto.paymentMethod,
      paidAt: result.payment.paidAt,
    };
  }

  // ==========================================
  // 6. Online Payment Webhook (bKash/Nagad/SSLCommerz)
  // ==========================================
  async processOnlinePaymentWebhook(dto: OnlinePaymentWebhookDto) {
    const existing = await this.prisma.raw.feePayment.findFirst({
      where: { transactionId: dto.transactionId },
    });

    if (existing) {
      return { message: 'Transaction already processed', receiptNo: existing.receiptNo };
    }

    const invoice = await this.prisma.raw.feeInvoice.findUnique({
      where: { id: dto.invoiceId },
    });

    if (!invoice) throw new NotFoundException('Invoice not found');

    return this.collectPayment(invoice.schoolId, 'SYSTEM_WEBHOOK', {
      invoiceId: dto.invoiceId,
      amount: dto.amount,
      paymentMethod: dto.paymentMethod,
      transactionId: dto.transactionId,
      remarks: 'Automated online gateway reconciliation',
    });
  }

  // ==========================================
  // 7. Double-Entry Accounting (Chart of Accounts & Vouchers)
  // ==========================================
  async createAccountHead(schoolId: string, dto: CreateAccountHeadDto) {
    const existing = await this.prisma.raw.accountHead.findFirst({
      where: { schoolId, code: dto.code },
    });
    if (existing) throw new ConflictException(`Account head with code ${dto.code} already exists`);

    return this.prisma.raw.accountHead.create({
      data: {
        schoolId,
        code: dto.code,
        name: dto.name,
        type: dto.type,
      },
    });
  }

  async listAccountHeads(schoolId: string) {
    return this.prisma.raw.accountHead.findMany({
      where: { schoolId },
      orderBy: { code: 'asc' },
    });
  }

  async createVoucher(
    schoolId: string,
    createdById: string,
    dto: CreateAccountingVoucherDto,
  ) {
    let totalDebit = 0;
    let totalCredit = 0;

    for (const e of dto.entries) {
      totalDebit += e.debitAmount ?? 0;
      totalCredit += e.creditAmount ?? 0;
    }

    // Double-entry validation: Debit must equal Credit
    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      throw new BadRequestException(
        `Voucher is unbalanced! Total Debit (${totalDebit}) must equal Total Credit (${totalCredit})`,
      );
    }

    const year = new Date().getFullYear();
    const voucherNo = `VCH-${year}-${Math.floor(10000 + Math.random() * 90000)}`;

    return this.prisma.raw.$transaction(async (tx) => {
      const voucher = await tx.accountingVoucher.create({
        data: {
          schoolId,
          voucherNo,
          type: dto.type,
          date: this.normalizeDate(dto.date),
          totalAmount: totalDebit,
          narration: dto.narration,
          reference: dto.reference,
          status: 'POSTED',
          createdById,
          entries: {
            create: dto.entries.map((e) => ({
              accountHeadId: e.accountHeadId,
              debitAmount: e.debitAmount ?? 0,
              creditAmount: e.creditAmount ?? 0,
              description: e.description,
            })),
          },
        },
      });

      // Update account head balances
      for (const e of dto.entries) {
        const head = await tx.accountHead.findUnique({
          where: { id: e.accountHeadId },
        });

        if (head) {
          const debit = e.debitAmount ?? 0;
          const credit = e.creditAmount ?? 0;
          let netDelta = 0;

          if (head.type === 'ASSET' || head.type === 'EXPENSE') {
            netDelta = debit - credit;
          } else {
            // LIABILITY, EQUITY, INCOME
            netDelta = credit - debit;
          }

          await tx.accountHead.update({
            where: { id: head.id },
            data: { balance: { increment: netDelta } },
          });
        }
      }

      return voucher;
    });
  }

  // ==========================================
  // 8. Financial Reports (Income Statement, Cashbook, Balance Sheet)
  // ==========================================
  async getIncomeStatement(schoolId: string, fromDateStr: string, toDateStr: string) {
    const fromDate = this.normalizeDate(fromDateStr);
    const toDate = this.normalizeDate(toDateStr);

    const accounts = await this.prisma.raw.accountHead.findMany({
      where: {
        schoolId,
        type: { in: ['INCOME', 'EXPENSE'] },
      },
      include: {
        entries: {
          where: {
            voucher: {
              date: { gte: fromDate, lte: toDate },
              status: 'POSTED',
            },
          },
        },
      },
    });

    let totalIncome = 0;
    let totalExpense = 0;

    const incomeBreakdown: any[] = [];
    const expenseBreakdown: any[] = [];

    for (const a of accounts) {
      let balance = 0;
      for (const e of a.entries) {
        if (a.type === 'INCOME') balance += Number(e.creditAmount) - Number(e.debitAmount);
        else balance += Number(e.debitAmount) - Number(e.creditAmount);
      }

      if (a.type === 'INCOME') {
        totalIncome += balance;
        incomeBreakdown.push({ code: a.code, name: a.name, amount: balance });
      } else {
        totalExpense += balance;
        expenseBreakdown.push({ code: a.code, name: a.name, amount: balance });
      }
    }

    return {
      fromDate: fromDateStr,
      toDate: toDateStr,
      incomes: incomeBreakdown,
      totalIncome,
      expenses: expenseBreakdown,
      totalExpense,
      netProfit: totalIncome - totalExpense,
    };
  }

  async getBalanceSheet(schoolId: string) {
    const accounts = await this.prisma.raw.accountHead.findMany({
      where: {
        schoolId,
        type: { in: ['ASSET', 'LIABILITY', 'EQUITY'] },
      },
    });

    let totalAssets = 0;
    let totalLiabilities = 0;
    let totalEquity = 0;

    const assets: any[] = [];
    const liabilities: any[] = [];
    const equity: any[] = [];

    for (const a of accounts) {
      const bal = Number(a.balance);
      if (a.type === 'ASSET') {
        totalAssets += bal;
        assets.push({ code: a.code, name: a.name, balance: bal });
      } else if (a.type === 'LIABILITY') {
        totalLiabilities += bal;
        liabilities.push({ code: a.code, name: a.name, balance: bal });
      } else if (a.type === 'EQUITY') {
        totalEquity += bal;
        equity.push({ code: a.code, name: a.name, balance: bal });
      }
    }

    return {
      assets,
      totalAssets,
      liabilities,
      totalLiabilities,
      equity,
      totalEquity,
      isBalanced: Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.01,
    };
  }

  async listInvoices(schoolId: string, studentId?: string) {
    const where: any = { schoolId };
    if (studentId) where.studentId = studentId;
    return this.prisma.raw.feeInvoice.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        student: { select: { firstName: true, lastName: true, studentId: true } },
        class: { select: { name: true } },
        items: { include: { feeHead: true } },
        payments: true,
      },
    });
  }
}
