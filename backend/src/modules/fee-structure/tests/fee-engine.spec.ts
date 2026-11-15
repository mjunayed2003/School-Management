import { describe, expect, it } from 'vitest';
import {
  calculateStudentFees,
  divideRound,
  getCalendarDaysDiff,
} from '../engine/fee-calculator.js';
import type {
  FeeCalculationContext,
  FeePlanInput,
  StudentFeeProfile,
} from '../engine/fee-engine.types.js';

describe('Fee Calculation Engine - Pure Logic & No Floats', () => {
  const studentProfile: StudentFeeProfile = {
    studentId: 'std-001',
    levelId: 'level-class-5',
    studentCategoryId: 'cat-general',
    siblingCount: 1, // Has 1 sibling
  };

  const sampleFeePlan: FeePlanInput = {
    id: 'plan-2026',
    name: 'Standard Fee Plan 2026',
    code: 'STD_2026',
    version: 1,
    items: [
      {
        id: 'item-tuition-class-5',
        feeHeadId: 'head-tuition',
        feeHeadName: 'Monthly Tuition',
        feeHeadCode: 'TUITION',
        levelId: 'level-class-5',
        amount: 300000n, // 3,000.00 BDT in poisha
      },
      {
        id: 'item-exam-class-5',
        feeHeadId: 'head-exam',
        feeHeadName: 'Term Exam Fee',
        feeHeadCode: 'EXAM',
        levelId: 'level-class-5',
        amount: 80000n, // 800.00 BDT in poisha
      },
      {
        id: 'item-session-all',
        feeHeadId: 'head-session',
        feeHeadName: 'Annual Session Fee',
        feeHeadCode: 'SESSION',
        levelId: null, // Global for all levels
        amount: 120000n, // 1,200.00 BDT in poisha
      },
    ],
    discountRules: [
      {
        id: 'rule-sibling',
        name: 'Sibling Tuition Discount 20%',
        code: 'SIBLING_20',
        category: 'SIBLING',
        discountType: 'PERCENT',
        discountValue: 2000n, // 20.00%
        isStackable: true,
        priority: 1,
        minSiblings: 1,
        applicableFeeHeadIds: ['head-tuition'],
      },
      {
        id: 'rule-merit',
        name: 'Merit Waiver Fixed 500 BDT',
        code: 'MERIT_500',
        category: 'MERIT',
        discountType: 'FIXED',
        discountValue: 50000n, // 500.00 BDT in poisha
        isStackable: true,
        priority: 2,
      },
    ],
    lateFineRules: [
      {
        id: 'rule-fine-per-day',
        name: 'Late Payment Fine 50 BDT/day',
        fineType: 'PER_DAY',
        amount: 5000n, // 50.00 BDT per day
        graceDays: 5,
        maxFineCap: 30000n, // 300.00 BDT cap
      },
    ],
  };

  // ============================================================================
  // 1. Gross Calculation & Profile Matching
  // ============================================================================
  describe('1. Gross Calculation & Specificity Matching', () => {
    it('sums all applicable items matching student level and global items', () => {
      const context: FeeCalculationContext = {
        student: studentProfile,
        feePlan: sampleFeePlan,
      };

      const result = calculateStudentFees(context);

      // Tuition (300,000) + Exam (80,000) + Session (120,000) = 500,000 poisha (5,000 BDT)
      expect(result.grossAmount).toBe(500000n);
      expect(result.items.length).toBe(3);
    });

    it('prefers more specific category-tailored fee item over general item', () => {
      const planWithCategorySpecifics: FeePlanInput = {
        ...sampleFeePlan,
        items: [
          ...sampleFeePlan.items,
          {
            id: 'item-tuition-scholarship',
            feeHeadId: 'head-tuition',
            feeHeadName: 'Monthly Tuition',
            feeHeadCode: 'TUITION',
            levelId: 'level-class-5',
            studentCategoryId: 'cat-scholarship',
            amount: 150000n, // Half tuition for scholarship category
          },
        ],
      };

      const studentWithCategory: StudentFeeProfile = {
        ...studentProfile,
        studentCategoryId: 'cat-scholarship',
      };

      const result = calculateStudentFees({
        student: studentWithCategory,
        feePlan: planWithCategorySpecifics,
      });

      // Scholarship tuition: 150,000 + Exam: 80,000 + Session: 120,000 = 350,000 poisha
      expect(result.grossAmount).toBe(350000n);
      const tuition = result.items.find((i) => i.feeHeadId === 'head-tuition');
      expect(tuition?.grossAmount).toBe(150000n);
    });
  });

  // ============================================================================
  // 2. Discount Rules: Percentage, Fixed, Sibling
  // ============================================================================
  describe('2. Discount Evaluation', () => {
    it('applies percentage discount to specific fee head only', () => {
      const planOnlySibling: FeePlanInput = {
        ...sampleFeePlan,
        discountRules: [sampleFeePlan.discountRules![0]!], // 20% on tuition only
      };

      const result = calculateStudentFees({
        student: studentProfile,
        feePlan: planOnlySibling,
      });

      // Tuition = 300,000 poisha. 20% of 300,000 = 60,000 poisha discount.
      expect(result.grossAmount).toBe(500000n);
      expect(result.totalDiscountAmount).toBe(60000n);
      expect(result.netBeforeFines).toBe(440000n);
      expect(result.discounts.length).toBe(1);
      expect(result.discounts[0]?.amount).toBe(60000n);
    });

    it('skips sibling discount if student has 0 siblings', () => {
      const studentNoSiblings: StudentFeeProfile = {
        ...studentProfile,
        siblingCount: 0,
      };

      const planOnlySibling: FeePlanInput = {
        ...sampleFeePlan,
        discountRules: [sampleFeePlan.discountRules![0]!],
      };

      const result = calculateStudentFees({
        student: studentNoSiblings,
        feePlan: planOnlySibling,
      });

      expect(result.totalDiscountAmount).toBe(0n);
      expect(result.netBeforeFines).toBe(500000n);
    });

    it('applies stackable discounts in priority order', () => {
      const result = calculateStudentFees({
        student: studentProfile,
        feePlan: sampleFeePlan, // Has sibling 20% (60,000) + fixed 500 BDT (50,000)
      });

      // Sibling discount = 60,000 poisha
      // Merit waiver = 50,000 poisha
      // Total discounts = 110,000 poisha
      expect(result.totalDiscountAmount).toBe(110000n);
      expect(result.netBeforeFines).toBe(390000n);
      expect(result.discounts.length).toBe(2);
      expect(result.discounts[0]?.code).toBe('SIBLING_20');
      expect(result.discounts[1]?.code).toBe('MERIT_500');
    });

    it('stops applying subsequent discounts when an exclusive rule applies', () => {
      const planWithExclusive: FeePlanInput = {
        ...sampleFeePlan,
        discountRules: [
          {
            id: 'rule-exclusive-orphan',
            name: '100% Orphan Waiver Exclusive',
            code: 'ORPHAN_100',
            category: 'CATEGORY_WAIVER',
            discountType: 'PERCENT',
            discountValue: 10000n, // 100.00%
            isStackable: false, // Exclusive!
            priority: 1,
            studentCategoryId: 'cat-orphan',
          },
          {
            id: 'rule-merit',
            name: 'Merit Waiver 500 BDT',
            code: 'MERIT_500',
            category: 'MERIT',
            discountType: 'FIXED',
            discountValue: 50000n,
            isStackable: true,
            priority: 2,
          },
        ],
      };

      const orphanStudent: StudentFeeProfile = {
        ...studentProfile,
        studentCategoryId: 'cat-orphan',
      };

      const result = calculateStudentFees({
        student: orphanStudent,
        feePlan: planWithExclusive,
      });

      // Exclusive 100% discount applies (500,000 poisha). MERIT_500 is skipped.
      expect(result.totalDiscountAmount).toBe(500000n);
      expect(result.netBeforeFines).toBe(0n);
      expect(result.discounts.length).toBe(1);
      expect(result.discounts[0]?.code).toBe('ORPHAN_100');
    });

    it('prevents total discounts from exceeding gross (net cannot be negative)', () => {
      const planHugeDiscount: FeePlanInput = {
        ...sampleFeePlan,
        discountRules: [
          {
            id: 'rule-huge-waiver',
            name: 'Overwhelming Waiver',
            code: 'HUGE_WAIVER',
            category: 'CUSTOM',
            discountType: 'FIXED',
            discountValue: 10000000n, // 100,000 BDT waiver on 5,000 BDT gross
            isStackable: false,
            priority: 1,
          },
        ],
      };

      const result = calculateStudentFees({
        student: studentProfile,
        feePlan: planHugeDiscount,
      });

      expect(result.totalDiscountAmount).toBe(500000n); // Capped at gross
      expect(result.netBeforeFines).toBe(0n);
      expect(result.netAmount).toBe(0n);
    });
  });

  // ============================================================================
  // 3. Late Fine Rules & Capping
  // ============================================================================
  describe('3. Late Fine Calculation & Capping', () => {
    it('charges 0 fine when payment is made before or on the due date', () => {
      const result = calculateStudentFees({
        student: studentProfile,
        feePlan: sampleFeePlan,
        dueDate: '2026-03-10',
        paymentDate: '2026-03-10',
      });

      expect(result.totalFineAmount).toBe(0n);
      expect(result.lateFines.length).toBe(0);
    });

    it('charges 0 fine when payment is within the grace period (5 grace days)', () => {
      const result = calculateStudentFees({
        student: studentProfile,
        feePlan: sampleFeePlan,
        dueDate: '2026-03-10',
        paymentDate: '2026-03-15', // 5 days late = within grace period
      });

      expect(result.totalFineAmount).toBe(0n);
      expect(result.lateFines.length).toBe(0);
    });

    it('charges per-day fine for days beyond grace period', () => {
      // 8 days late: graceDays = 5, chargeableDays = 8 - 5 = 3 days.
      // Rate = 50 BDT (5,000 poisha)/day -> 3 * 5,000 = 15,000 poisha (150 BDT).
      const result = calculateStudentFees({
        student: studentProfile,
        feePlan: sampleFeePlan,
        dueDate: '2026-03-10',
        paymentDate: '2026-03-18', // 8 days late
      });

      expect(result.totalFineAmount).toBe(15000n);
      expect(result.lateFines.length).toBe(1);
      expect(result.lateFines[0]?.chargeableDays).toBe(3);
      expect(result.lateFines[0]?.capped).toBe(false);
      expect(result.netAmount).toBe(result.netBeforeFines + 15000n);
    });

    it('caps per-day fine when exceeding maxFineCap', () => {
      // 20 days late: graceDays = 5, chargeableDays = 15 days.
      // Uncapped: 15 * 5,000 = 75,000 poisha.
      // Max fine cap: 30,000 poisha (300 BDT).
      const result = calculateStudentFees({
        student: studentProfile,
        feePlan: sampleFeePlan,
        dueDate: '2026-03-10',
        paymentDate: '2026-03-30', // 20 days late
      });

      expect(result.totalFineAmount).toBe(30000n); // Capped!
      expect(result.lateFines[0]?.capped).toBe(true);
      expect(result.netAmount).toBe(result.netBeforeFines + 30000n);
    });
  });

  // ============================================================================
  // 4. Rounding Rules & Fixed Point Math
  // ============================================================================
  describe('4. Rounding Rules', () => {
    it('divides using HALF_UP, FLOOR, and CEIL correctly', () => {
      // 10 / 3 = 3.333...
      expect(divideRound(10n, 3n, 'FLOOR')).toBe(3n);
      expect(divideRound(10n, 3n, 'CEIL')).toBe(4n);
      expect(divideRound(10n, 3n, 'HALF_UP')).toBe(3n);

      // 11 / 2 = 5.5 -> HALF_UP rounds to 6
      expect(divideRound(11n, 2n, 'HALF_UP')).toBe(6n);
      expect(divideRound(11n, 2n, 'FLOOR')).toBe(5n);
    });

    it('calculates calendar days difference accurately', () => {
      const d1 = new Date('2026-05-15T00:00:00Z');
      const d2 = new Date('2026-05-10T00:00:00Z');
      expect(getCalendarDaysDiff(d1, d2)).toBe(5);
    });
  });

  // ============================================================================
  // 5. NO FLOATS SCAN: Strict Integer Poisha Verification
  // ============================================================================
  describe('5. No Floats Verification Scan', () => {
    it('verifies that all monetary context and breakdown outputs are strictly integer BigInts or integer numbers', () => {
      const result = calculateStudentFees({
        student: studentProfile,
        feePlan: sampleFeePlan,
        dueDate: '2026-03-10',
        paymentDate: '2026-03-18',
      });

      function assertNoFloats(val: any, path: string) {
        if (typeof val === 'number') {
          expect(
            Number.isInteger(val),
            `Expected integer at path '${path}', but found float: ${val}`,
          ).toBe(true);
        } else if (typeof val === 'bigint') {
          // BigInt is guaranteed integer
          expect(typeof val).toBe('bigint');
        } else if (Array.isArray(val)) {
          val.forEach((item, idx) => assertNoFloats(item, `${path}[${idx}]`));
        } else if (val && typeof val === 'object' && !(val instanceof Date)) {
          for (const [key, prop] of Object.entries(val)) {
            assertNoFloats(prop, `${path}.${key}`);
          }
        }
      }

      assertNoFloats(result, 'FeeCalculationBreakdown');

      // Specifically check key amounts are BigInts
      expect(typeof result.grossAmount).toBe('bigint');
      expect(typeof result.totalDiscountAmount).toBe('bigint');
      expect(typeof result.netBeforeFines).toBe('bigint');
      expect(typeof result.totalFineAmount).toBe('bigint');
      expect(typeof result.netAmount).toBe('bigint');

      for (const item of result.items) {
        expect(typeof item.grossAmount).toBe('bigint');
        expect(typeof item.discountAmount).toBe('bigint');
        expect(typeof item.netAmount).toBe('bigint');
      }
    });
  });
});
