import { z } from 'zod';

export const LeaveTypeEnum = z.enum([
  'CASUAL',
  'SICK',
  'MATERNITY',
  'EARNED',
]);

export const LeaveStatusEnum = z.enum(['APPROVED', 'REJECTED']);

// 1. Staff Profile
export const createStaffProfileSchema = z.object({
  userId: z.string().uuid(),
  designation: z.string().min(2).max(100),
  department: z.string().min(2).max(100),
  joiningDate: z.string().min(10),
  bankAccountNo: z.string().max(50).optional(),
  bankName: z.string().max(100).optional(),
});
export type CreateStaffProfileDto = z.infer<typeof createStaffProfileSchema>;

// 2. Leave Application
export const applyLeaveSchema = z.object({
  leaveType: LeaveTypeEnum.default('CASUAL'),
  startDate: z.string().min(10),
  endDate: z.string().min(10),
  reason: z.string().min(2).max(500),
});
export type ApplyLeaveDto = z.infer<typeof applyLeaveSchema>;

export const reviewLeaveSchema = z.object({
  status: LeaveStatusEnum,
  reviewRemarks: z.string().max(255).optional(),
});
export type ReviewLeaveDto = z.infer<typeof reviewLeaveSchema>;

// 3. Salary Structure
export const createSalaryStructureSchema = z.object({
  staffId: z.string().uuid(),
  basicSalary: z.number().positive(),
  houseRent: z.number().min(0).optional().default(0),
  medicalAllowance: z.number().min(0).optional().default(0),
  conveyance: z.number().min(0).optional().default(0),
  providentFund: z.number().min(0).optional().default(0),
  taxDeduction: z.number().min(0).optional().default(0),
});
export type CreateSalaryStructureDto = z.infer<
  typeof createSalaryStructureSchema
>;

// 4. Generate Monthly Payslips
export const generateMonthlyPayslipsSchema = z.object({
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2020).max(2050),
});
export type GenerateMonthlyPayslipsDto = z.infer<
  typeof generateMonthlyPayslipsSchema
>;

// 5. Transport Vehicle & GPS
export const createVehicleSchema = z.object({
  vehicleNumber: z.string().min(2).max(50),
  driverName: z.string().min(2).max(100),
  driverPhone: z.string().min(6).max(20),
  capacity: z.number().int().positive().default(40),
});
export type CreateVehicleDto = z.infer<typeof createVehicleSchema>;

export const updateVehicleGpsSchema = z.object({
  vehicleId: z.string().uuid(),
  lat: z.number(),
  lng: z.number(),
});
export type UpdateVehicleGpsDto = z.infer<typeof updateVehicleGpsSchema>;

// 6. Transport Route
export const createTransportRouteSchema = z.object({
  vehicleId: z.string().uuid().optional(),
  name: z.string().min(2).max(100),
  stops: z.array(
    z.object({
      name: z.string(),
      time: z.string().optional(),
      fare: z.number().min(0).optional(),
    }),
  ),
  monthlyFee: z.number().min(0).default(0),
});
export type CreateTransportRouteDto = z.infer<
  typeof createTransportRouteSchema
>;

export const allocateStudentTransportSchema = z.object({
  studentId: z.string().uuid(),
  routeId: z.string().uuid(),
  stopName: z.string().min(2),
});
export type AllocateStudentTransportDto = z.infer<
  typeof allocateStudentTransportSchema
>;

// 7. Library Books
export const createBookSchema = z.object({
  isbn: z.string().max(50).optional(),
  title: z.string().min(2).max(200),
  author: z.string().min(2).max(100),
  category: z.string().max(50).optional(),
  totalCopies: z.number().int().positive().default(1),
  shelfLocation: z.string().max(50).optional(),
});
export type CreateBookDto = z.infer<typeof createBookSchema>;

export const issueBookSchema = z.object({
  bookId: z.string().uuid(),
  studentId: z.string().uuid(),
  days: z.number().int().positive().default(14),
});
export type IssueBookDto = z.infer<typeof issueBookSchema>;

// 8. Canteen Wallet & Orders
export const rechargeCanteenWalletSchema = z.object({
  studentId: z.string().uuid(),
  rfidCardNumber: z.string().min(4).max(50),
  amount: z.number().positive(),
  dailyLimit: z.number().positive().optional().default(200),
});
export type RechargeCanteenWalletDto = z.infer<
  typeof rechargeCanteenWalletSchema
>;

export const createCanteenOrderSchema = z.object({
  rfidCardNumber: z.string().min(4),
  items: z
    .array(
      z.object({
        itemId: z.string().uuid().optional(),
        name: z.string(),
        price: z.number().positive(),
        qty: z.number().int().positive().default(1),
      }),
    )
    .min(1),
});
export type CreateCanteenOrderDto = z.infer<typeof createCanteenOrderSchema>;

