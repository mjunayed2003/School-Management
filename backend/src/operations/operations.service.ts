import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type {
  CreateStaffProfileDto,
  ApplyLeaveDto,
  ReviewLeaveDto,
  CreateSalaryStructureDto,
  GenerateMonthlyPayslipsDto,
  CreateVehicleDto,
  UpdateVehicleGpsDto,
  CreateTransportRouteDto,
  AllocateStudentTransportDto,
  CreateBookDto,
  IssueBookDto,
  RechargeCanteenWalletDto,
  CreateCanteenOrderDto,
} from './schemas/operations.schema.js';

@Injectable()
export class OperationsService {
  constructor(private readonly prisma: PrismaService) {}

  private normalizeDate(dateStr: string): Date {
    const d = new Date(dateStr);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  }

  // ==========================================
  // 1. Staff Profiles & HR
  // ==========================================
  async createStaffProfile(schoolId: string, dto: CreateStaffProfileDto) {
    const existing = await this.prisma.raw.staffProfile.findUnique({
      where: { userId: dto.userId },
    });
    if (existing) throw new ConflictException('Staff profile already exists for this user');

    return this.prisma.raw.staffProfile.create({
      data: {
        schoolId,
        userId: dto.userId,
        designation: dto.designation,
        department: dto.department,
        joiningDate: this.normalizeDate(dto.joiningDate),
        bankAccountNo: dto.bankAccountNo,
        bankName: dto.bankName,
      },
    });
  }

  async listStaffProfiles(schoolId: string) {
    return this.prisma.raw.staffProfile.findMany({
      where: { schoolId },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
      },
    });
  }

  // ==========================================
  // 2. Leave Application & Approval
  // ==========================================
  async applyLeave(schoolId: string, staffId: string, dto: ApplyLeaveDto) {
    const start = this.normalizeDate(dto.startDate);
    const end = this.normalizeDate(dto.endDate);
    const daysCount = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);

    return this.prisma.raw.leaveApplication.create({
      data: {
        schoolId,
        staffId,
        leaveType: dto.leaveType,
        startDate: start,
        endDate: end,
        daysCount,
        reason: dto.reason,
        status: 'PENDING',
      },
    });
  }

  async listLeaveApplications(schoolId: string, status?: string) {
    const where: any = { schoolId };
    if (status) where.status = status;
    return this.prisma.raw.leaveApplication.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        staff: { select: { id: true, firstName: true, lastName: true, email: true } },
        approvedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async reviewLeave(
    schoolId: string,
    reviewerId: string,
    leaveId: string,
    dto: ReviewLeaveDto,
  ) {
    const leave = await this.prisma.raw.leaveApplication.findFirst({
      where: { id: leaveId, schoolId },
    });
    if (!leave) throw new NotFoundException('Leave application not found');

    return this.prisma.raw.leaveApplication.update({
      where: { id: leaveId },
      data: {
        status: dto.status,
        reviewRemarks: dto.reviewRemarks,
        approvedById: reviewerId,
      },
    });
  }

  // ==========================================
  // 3. Salary Structures & Monthly Payslips
  // ==========================================
  async createOrUpdateSalaryStructure(schoolId: string, dto: CreateSalaryStructureDto) {
    const existing = await this.prisma.raw.salaryStructure.findUnique({
      where: { staffId: dto.staffId },
    });

    if (existing) {
      return this.prisma.raw.salaryStructure.update({
        where: { id: existing.id },
        data: {
          basicSalary: dto.basicSalary,
          houseRent: dto.houseRent ?? 0,
          medicalAllowance: dto.medicalAllowance ?? 0,
          conveyance: dto.conveyance ?? 0,
          providentFund: dto.providentFund ?? 0,
          taxDeduction: dto.taxDeduction ?? 0,
        },
      });
    }

    return this.prisma.raw.salaryStructure.create({
      data: {
        schoolId,
        staffId: dto.staffId,
        basicSalary: dto.basicSalary,
        houseRent: dto.houseRent ?? 0,
        medicalAllowance: dto.medicalAllowance ?? 0,
        conveyance: dto.conveyance ?? 0,
        providentFund: dto.providentFund ?? 0,
        taxDeduction: dto.taxDeduction ?? 0,
      },
    });
  }

  async generateMonthlyPayslips(schoolId: string, dto: GenerateMonthlyPayslipsDto) {
    const structures = await this.prisma.raw.salaryStructure.findMany({
      where: { schoolId },
      include: {
        staff: { select: { id: true, firstName: true, lastName: true, status: true } },
      },
    });

    let generatedCount = 0;

    await this.prisma.raw.$transaction(async (tx) => {
      for (const s of structures) {
        if (s.staff.status !== 'ACTIVE') continue;

        const basic = Number(s.basicSalary);
        const allowances =
          Number(s.houseRent) + Number(s.medicalAllowance) + Number(s.conveyance);
        const deductions = Number(s.providentFund) + Number(s.taxDeduction);
        const net = basic + allowances - deductions;

        const existing = await tx.payslip.findUnique({
          where: {
            schoolId_staffId_month_year: {
              schoolId,
              staffId: s.staffId,
              month: dto.month,
              year: dto.year,
            },
          },
        });

        if (!existing) {
          await tx.payslip.create({
            data: {
              schoolId,
              staffId: s.staffId,
              month: dto.month,
              year: dto.year,
              basicSalary: basic,
              totalAllowances: allowances,
              totalDeductions: deductions,
              netSalary: net,
              status: 'UNPAID',
            },
          });
          generatedCount++;
        }
      }
    });

    return {
      success: true,
      month: dto.month,
      year: dto.year,
      generatedCount,
    };
  }

  async disburseSalary(schoolId: string, payslipId: string, paymentMethod = 'BANK_TRANSFER') {
    const payslip = await this.prisma.raw.payslip.findFirst({
      where: { id: payslipId, schoolId },
    });
    if (!payslip) throw new NotFoundException('Payslip not found');

    return this.prisma.raw.payslip.update({
      where: { id: payslipId },
      data: {
        status: 'PAID',
        paymentMethod,
        disbursedAt: new Date(),
      },
    });
  }

  // ==========================================
  // 4. Transport & Live GPS Tracking
  // ==========================================
  async createVehicle(schoolId: string, dto: CreateVehicleDto) {
    return this.prisma.raw.transportVehicle.create({
      data: {
        schoolId,
        vehicleNumber: dto.vehicleNumber,
        driverName: dto.driverName,
        driverPhone: dto.driverPhone,
        capacity: dto.capacity,
      },
    });
  }

  async updateVehicleGps(schoolId: string, dto: UpdateVehicleGpsDto) {
    const vehicle = await this.prisma.raw.transportVehicle.findFirst({
      where: { id: dto.vehicleId, schoolId },
    });
    if (!vehicle) throw new NotFoundException('Vehicle not found');

    return this.prisma.raw.transportVehicle.update({
      where: { id: dto.vehicleId },
      data: {
        currentLat: dto.lat,
        currentLng: dto.lng,
        lastGpsUpdate: new Date(),
      },
    });
  }

  async createRoute(schoolId: string, dto: CreateTransportRouteDto) {
    return this.prisma.raw.transportRoute.create({
      data: {
        schoolId,
        vehicleId: dto.vehicleId,
        name: dto.name,
        stops: dto.stops,
        monthlyFee: dto.monthlyFee,
      },
    });
  }

  async allocateStudentTransport(schoolId: string, dto: AllocateStudentTransportDto) {
    const existing = await this.prisma.raw.studentTransport.findUnique({
      where: { studentId: dto.studentId },
    });

    if (existing) {
      return this.prisma.raw.studentTransport.update({
        where: { id: existing.id },
        data: { routeId: dto.routeId, stopName: dto.stopName },
      });
    }

    return this.prisma.raw.studentTransport.create({
      data: {
        schoolId,
        studentId: dto.studentId,
        routeId: dto.routeId,
        stopName: dto.stopName,
      },
    });
  }

  // ==========================================
  // 5. Library Management & Fines
  // ==========================================
  async createBook(schoolId: string, dto: CreateBookDto) {
    return this.prisma.raw.libraryBook.create({
      data: {
        schoolId,
        isbn: dto.isbn,
        title: dto.title,
        author: dto.author,
        category: dto.category,
        totalCopies: dto.totalCopies,
        availableCopies: dto.totalCopies,
        shelfLocation: dto.shelfLocation,
      },
    });
  }

  async issueBook(schoolId: string, dto: IssueBookDto) {
    const book = await this.prisma.raw.libraryBook.findFirst({
      where: { id: dto.bookId, schoolId },
    });
    if (!book) throw new NotFoundException('Book not found');

    if (book.availableCopies <= 0) {
      throw new BadRequestException('No available copies left for this book');
    }

    const now = new Date();
    const dueDate = new Date(now.getTime() + dto.days * 24 * 60 * 60 * 1000);

    return this.prisma.raw.$transaction(async (tx) => {
      // 1. Decrement available copies
      await tx.libraryBook.update({
        where: { id: book.id },
        data: { availableCopies: { decrement: 1 } },
      });

      // 2. Create Issue record
      return tx.bookIssue.create({
        data: {
          schoolId,
          bookId: dto.bookId,
          studentId: dto.studentId,
          issueDate: now,
          dueDate,
          status: 'ISSUED',
        },
      });
    });
  }

  async returnBook(schoolId: string, issueId: string) {
    const issue = await this.prisma.raw.bookIssue.findFirst({
      where: { id: issueId, schoolId },
      include: { book: true },
    });
    if (!issue) throw new NotFoundException('Book issue record not found');
    if (issue.status === 'RETURNED') {
      throw new BadRequestException('Book is already marked returned');
    }

    const now = new Date();
    let fineAmount = 0;

    // Check overdue: 5 BDT per overdue day
    if (now > issue.dueDate) {
      const overdueDays = Math.ceil(
        (now.getTime() - issue.dueDate.getTime()) / (1000 * 60 * 60 * 24),
      );
      fineAmount = overdueDays * 5;
    }

    return this.prisma.raw.$transaction(async (tx) => {
      // 1. Increment available copies
      await tx.libraryBook.update({
        where: { id: issue.bookId },
        data: { availableCopies: { increment: 1 } },
      });

      // 2. Mark returned
      return tx.bookIssue.update({
        where: { id: issueId },
        data: {
          returnDate: now,
          fineAmount,
          status: 'RETURNED',
        },
      });
    });
  }

  // ==========================================
  // 6. Cashless RFID Canteen POS
  // ==========================================
  async rechargeCanteenWallet(schoolId: string, dto: RechargeCanteenWalletDto) {
    const existing = await this.prisma.raw.canteenWallet.findFirst({
      where: { schoolId, OR: [{ studentId: dto.studentId }, { rfidCardNumber: dto.rfidCardNumber }] },
    });

    if (existing) {
      return this.prisma.raw.canteenWallet.update({
        where: { id: existing.id },
        data: {
          balance: { increment: dto.amount },
          dailyLimit: dto.dailyLimit,
        },
      });
    }

    return this.prisma.raw.canteenWallet.create({
      data: {
        schoolId,
        studentId: dto.studentId,
        rfidCardNumber: dto.rfidCardNumber,
        balance: dto.amount,
        dailyLimit: dto.dailyLimit,
      },
    });
  }

  async processCanteenOrder(schoolId: string, dto: CreateCanteenOrderDto) {
    const wallet = await this.prisma.raw.canteenWallet.findFirst({
      where: { schoolId, rfidCardNumber: dto.rfidCardNumber },
      include: { student: { select: { firstName: true, lastName: true, studentId: true } } },
    });

    if (!wallet) throw new NotFoundException('Canteen RFID wallet not found');

    const totalAmount = dto.items.reduce((acc, i) => acc + i.price * (i.qty ?? 1), 0);

    if (Number(wallet.balance) < totalAmount) {
      throw new BadRequestException(
        `Insufficient wallet balance. Required: ${totalAmount}, Available: ${wallet.balance.toString()}`,
      );
    }

    const year = new Date().getFullYear();
    const orderNumber = `CAN-${year}-${Math.floor(10000 + Math.random() * 90000)}`;

    return this.prisma.raw.$transaction(async (tx) => {
      // 1. Deduct wallet balance
      const updatedWallet = await tx.canteenWallet.update({
        where: { id: wallet.id },
        data: { balance: { decrement: totalAmount } },
      });

      // 2. Create Canteen Order
      const order = await tx.canteenOrder.create({
        data: {
          schoolId,
          studentId: wallet.studentId,
          orderNumber,
          totalAmount,
          items: dto.items,
          status: 'PAID',
        },
      });

      return {
        success: true,
        orderNumber: order.orderNumber,
        studentName: `${wallet.student.firstName} ${wallet.student.lastName}`,
        totalAmount,
        remainingBalance: updatedWallet.balance,
      };
    });
  }
}
