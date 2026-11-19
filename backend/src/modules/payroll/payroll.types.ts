import {
  PayrollPaymentMethod,
  EmployeeLoanType,
  EmployeeLoanStatus,
  PayrollRunStatus,
  PayrollItemStatus,
} from '@prisma/client';

export {
  PayrollPaymentMethod,
  EmployeeLoanType,
  EmployeeLoanStatus,
  PayrollRunStatus,
  PayrollItemStatus,
};

export type SalaryComponentType = 'BASIC' | 'ALLOWANCE' | 'DEDUCTION';
export type SalaryComponentCalculation = 'FIXED' | 'PERCENTAGE';

export interface SalaryComponent {
  name: string;
  type: SalaryComponentType;
  calculation: SalaryComponentCalculation;
  value: number; // minor units if fixed, percentage (e.g. 10 = 10%) if percentage
}

export interface DecryptedSalaryComponents {
  basic: number; // minor units
  allowances: Array<{ name: string; amount: number }>;
  deductions: Array<{ name: string; amount: number }>;
  attendanceDeduction: number;
  loanDeduction: number;
  adjustments: number;
  grossSalary: number;
  totalDeductions: number;
  netSalary: number;
}

export interface DecryptedPayrollItemView {
  id: string;
  payrollRunId: string;
  teacherId: string;
  teacherNameBn: string;
  teacherNameEn: string;
  designation: string;
  grossSalary: number;
  totalDeductions: number;
  netSalary: number;
  components: DecryptedSalaryComponents;
  unpaidLeaveDays: number;
  absentDays: number;
  paymentMethod: PayrollPaymentMethod;
  status: PayrollItemStatus;
  adjustmentAmount: number;
  adjustmentReason?: string | null;
}
