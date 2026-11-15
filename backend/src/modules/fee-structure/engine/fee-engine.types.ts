// ==============================================================================
// Fee Structure Pure Calculation Engine - Types
// All monetary values are integer minor units (poisha: 1 BDT = 100 poisha).
// Zero floats allowed.
// ==============================================================================

export type FeeRoundingRule = 'HALF_UP' | 'FLOOR' | 'CEIL';

export interface StudentFeeProfile {
  studentId: string;
  levelId: string;
  studentCategoryId?: string | null | undefined;
  subjectGroupId?: string | null | undefined;
  shiftId?: string | null | undefined;
  siblingCount?: number | undefined; // Count of siblings enrolled (e.g. 1 means has 1 sibling)
}

export interface FeePlanItemInput {
  id: string;
  feeHeadId: string;
  feeHeadName: string;
  feeHeadCode: string;
  levelId?: string | null | undefined;
  studentCategoryId?: string | null | undefined;
  subjectGroupId?: string | null | undefined;
  shiftId?: string | null | undefined;
  amount: bigint; // In poisha
}

export interface DiscountRuleInput {
  id: string;
  name: string;
  code: string;
  category: 'SIBLING' | 'CATEGORY_WAIVER' | 'SCHOLARSHIP' | 'STAFF_CHILD' | 'MERIT' | 'CUSTOM';
  discountType: 'PERCENT' | 'FIXED';
  discountValue: bigint; // Poisha if FIXED, hundredths of percent if PERCENT (e.g. 1000n = 10.00%)
  isStackable: boolean;
  priority: number; // 1 = highest priority
  minSiblings?: number | undefined;
  studentCategoryId?: string | null | undefined;
  applicableFeeHeadIds?: string[] | undefined; // If empty, applies to all items in plan
}

export interface LateFineRuleInput {
  id: string;
  name: string;
  fineType: 'FIXED' | 'PER_DAY';
  amount: bigint; // In poisha (fixed amount or per-day amount)
  graceDays: number;
  maxFineCap?: bigint | null | undefined; // In poisha
  applicableFeeHeadIds?: string[] | undefined;
}

export interface FeePlanInput {
  id: string;
  name: string;
  code: string;
  version: number;
  items: FeePlanItemInput[];
  discountRules?: DiscountRuleInput[] | undefined;
  lateFineRules?: LateFineRuleInput[] | undefined;
}

export interface FeeCalculationContext {
  student: StudentFeeProfile;
  feePlan: FeePlanInput;
  dueDate?: Date | string | null | undefined;
  paymentDate?: Date | string | null | undefined;
  roundingRule?: FeeRoundingRule | undefined;
}

export interface ItemizedFeeItem {
  feeHeadId: string;
  feeHeadName: string;
  feeHeadCode: string;
  grossAmount: bigint; // Poisha
  discountAmount: bigint; // Poisha
  netAmount: bigint; // Poisha
}

export interface AppliedDiscount {
  ruleId: string;
  name: string;
  code: string;
  category: string;
  discountType: 'PERCENT' | 'FIXED';
  discountValue: bigint;
  amount: bigint; // Calculated discount amount in poisha
  reason: string;
}

export interface AppliedLateFine {
  ruleId: string;
  name: string;
  fineType: 'FIXED' | 'PER_DAY';
  daysLate: number;
  chargeableDays: number;
  rate: bigint;
  amount: bigint; // Calculated fine in poisha
  capped: boolean;
}

export interface FeeCalculationBreakdown {
  feePlanId: string;
  feePlanCode: string;
  feePlanVersion: number;
  studentId: string;
  currency: 'BDT';
  items: ItemizedFeeItem[];
  grossAmount: bigint; // Poisha
  discounts: AppliedDiscount[];
  totalDiscountAmount: bigint; // Poisha
  netBeforeFines: bigint; // Poisha
  lateFines: AppliedLateFine[];
  totalFineAmount: bigint; // Poisha
  netAmount: bigint; // Poisha (gross - discounts + fines, >= 0n)
}
