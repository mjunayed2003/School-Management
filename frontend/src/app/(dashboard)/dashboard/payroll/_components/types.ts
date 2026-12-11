export type PayrollTab = 'structures' | 'assignments' | 'runs' | 'loans';

export interface SalaryComponent {
  name: string;
  type: 'BASIC' | 'ALLOWANCE' | 'DEDUCTION';
  calculation: 'FIXED' | 'PERCENTAGE';
  value: number;
}

export interface SalaryStructure {
  id: string;
  name: string;
  description?: string | null;
  components?: SalaryComponent[];
  isActive?: boolean;
}

export interface TeacherOption {
  id: string;
  nameEn?: string;
  nameBn?: string;
  designation?: string;
}

export interface PayrollAssignment {
  id: string;
  teacherId: string;
  teacherNameEn?: string;
  teacherNameBn?: string;
  designation?: string;
  teacher?: { nameEn?: string; nameBn?: string; designation?: string };
  salaryStructureId?: string | null;
  salaryStructureName?: string | null;
  salaryStructure?: { name?: string } | null;
  baseSalaryMinorUnits?: number;
  baseSalary?: number;
  paymentMethod?: string;
  effectiveFrom?: string;
  isActive?: boolean;
}

export interface PayrollRunItem {
  id: string;
  title: string;
  year: number;
  month: number;
  status: string;
  preparerId?: string | null;
  totalGrossSalary?: number | string;
  totalDeductions?: number | string;
  totalNetSalary?: number | string;
  totalGrossMinorUnits?: number | string;
  totalNetMinorUnits?: number | string;
  createdAt?: string;
}

export interface DecryptedRunItemRow {
  id: string;
  payrollRunId: string;
  teacherId: string;
  teacherNameBn: string;
  teacherNameEn: string;
  designation: string;
  grossSalary: number;
  totalDeductions: number;
  netSalary: number;
  unpaidLeaveDays: number;
  absentDays: number;
  paymentMethod: string;
  status: string;
  adjustmentAmount: number;
  adjustmentReason?: string | null;
}

export interface EmployeeLoanItem {
  id: string;
  loanType: string;
  principalAmount?: number | string;
  principalAmountMinorUnits?: number | string;
  remainingBalance?: number | string;
  remainingBalanceMinorUnits?: number | string;
  totalInstallments?: number;
  paidInstallments?: number;
  monthlyInstallment?: number | string;
  monthlyInstallmentMinorUnits?: number | string;
  status: string;
  reason?: string | null;
}

export function formatBdtFromPoisha(poisha: number | string | undefined | null): string {
  const num = typeof poisha === 'string' ? Number(poisha) : poisha;
  const safe = typeof num === 'number' && Number.isFinite(num) ? num : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const taka = Math.floor(abs / 100);
  const rem = Math.round(abs % 100);
  return `${sign}৳ ${taka.toLocaleString('en-US')}.${String(rem).padStart(2, '0')}`;
}

export function getComponentValue(
  components: SalaryComponent[] | undefined,
  matcher: (c: SalaryComponent) => boolean,
): number {
  if (!Array.isArray(components)) return 0;
  const found = components.find(matcher);
  return found ? Number(found.value || 0) : 0;
}

export function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}
