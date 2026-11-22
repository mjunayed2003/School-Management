import { describe, expect, it } from 'vitest';
import { SubscriptionBillingCycle } from '@prisma/client';
import { calculatePlanItemizedInvoice } from '../services/invoice-generator.service.js';
import { calculateProration } from '../services/tenant-subscriptions.service.js';

describe('Invoice Calculation & Proration (Integer Minor Units)', () => {
  describe('calculatePlanItemizedInvoice Table Tests', () => {
    it.each([
      {
        scenario: 'Active student count below minimum monthly fee floor',
        studentCount: 40,
        perStudentMonthlyPoisha: 2000, // 20 BDT
        minimumMonthlyFeePoisha: 300000, // 3000 BDT
        billingCycle: SubscriptionBillingCycle.MONTHLY,
        annualDiscountBasisPoints: 1500,
        setupFeePoisha: 0,
        hardwareAddonPoisha: 0,
        expectedGross: 300000,
        expectedDiscount: 0,
        expectedTotalNet: 300000,
      },
      {
        scenario: 'Active student count exceeds minimum monthly fee floor',
        studentCount: 200,
        perStudentMonthlyPoisha: 2000, // 20 BDT -> 4,000 BDT = 400,000 poisha
        minimumMonthlyFeePoisha: 300000, // 3000 BDT
        billingCycle: SubscriptionBillingCycle.MONTHLY,
        annualDiscountBasisPoints: 1500,
        setupFeePoisha: 0,
        hardwareAddonPoisha: 0,
        expectedGross: 400000,
        expectedDiscount: 0,
        expectedTotalNet: 400000,
      },
      {
        scenario: 'Annual cycle with 15% discount (1500 basis points)',
        studentCount: 250,
        perStudentMonthlyPoisha: 2500, // 25 BDT -> 6,250 BDT/mo = 625,000 poisha/mo
        minimumMonthlyFeePoisha: 500000, // 5000 BDT
        billingCycle: SubscriptionBillingCycle.ANNUAL,
        annualDiscountBasisPoints: 1500, // 15%
        setupFeePoisha: 0,
        hardwareAddonPoisha: 0,
        expectedGross: 7500000, // 625,000 * 12 = 75,000 BDT
        expectedDiscount: 1125000, // 75,000 * 15% = 11,250 BDT
        expectedTotalNet: 6375000, // 63,750 BDT
      },
      {
        scenario: 'Annual cycle with setup fee and hardware addon',
        studentCount: 100,
        perStudentMonthlyPoisha: 2000, // 20 BDT -> 2,000 BDT/mo
        minimumMonthlyFeePoisha: 300000, // 3,000 BDT minimum floor applied -> 36,000 BDT gross
        billingCycle: SubscriptionBillingCycle.ANNUAL,
        annualDiscountBasisPoints: 1000, // 10% -> discount 3,600 BDT (360,000 poisha)
        setupFeePoisha: 500000, // 5,000 BDT
        hardwareAddonPoisha: 200000, // 2,000 BDT
        expectedGross: 3600000,
        expectedDiscount: 360000,
        expectedTotalNet: 3940000, // (3600000 - 360000) + 500000 + 200000 = 39,400 BDT
      },
      {
        scenario: 'Zero students enrolled still triggers minimum monthly fee',
        studentCount: 0,
        perStudentMonthlyPoisha: 2000,
        minimumMonthlyFeePoisha: 300000,
        billingCycle: SubscriptionBillingCycle.MONTHLY,
        annualDiscountBasisPoints: 1500,
        setupFeePoisha: 0,
        hardwareAddonPoisha: 0,
        expectedGross: 300000,
        expectedDiscount: 0,
        expectedTotalNet: 300000,
      },
    ])(
      '$scenario',
      ({
        studentCount,
        perStudentMonthlyPoisha,
        minimumMonthlyFeePoisha,
        billingCycle,
        annualDiscountBasisPoints,
        setupFeePoisha,
        hardwareAddonPoisha,
        expectedGross,
        expectedDiscount,
        expectedTotalNet,
      }) => {
        const result = calculatePlanItemizedInvoice({
          studentCount,
          perStudentMonthlyPoisha,
          minimumMonthlyFeePoisha,
          billingCycle,
          annualDiscountBasisPoints,
          setupFeePoisha,
          hardwareAddonPoisha,
        });

        expect(result.grossAmountPoisha).toBe(expectedGross);
        expect(result.discountPoisha).toBe(expectedDiscount);
        expect(result.totalNetAmountPoisha).toBe(expectedTotalNet);

        // Strictly verify that every monetary property is an integer (zero floating points)
        expect(Number.isInteger(result.calculatedStudentChargePoisha)).toBe(true);
        expect(Number.isInteger(result.effectiveMonthlyBasePoisha)).toBe(true);
        expect(Number.isInteger(result.grossAmountPoisha)).toBe(true);
        expect(Number.isInteger(result.discountPoisha)).toBe(true);
        expect(Number.isInteger(result.netStudentChargePoisha)).toBe(true);
        expect(Number.isInteger(result.totalNetAmountPoisha)).toBe(true);
      },
    );

    it('enforces integer rounding without precision loss on fractional basis points', () => {
      // 123 students @ 17 BDT (1700 poisha) = 209,100 poisha.
      // Minimum fee: 200,000 poisha.
      // Effective base: 209,100 poisha.
      // Annual gross (12 mo): 2,509,200 poisha.
      // Discount at 1234 basis points (12.34%):
      // Math.round((2,509,200 * 1234) / 10000) = Math.round(309635.28) = 309635 poisha.
      const result = calculatePlanItemizedInvoice({
        studentCount: 123,
        perStudentMonthlyPoisha: 1700,
        minimumMonthlyFeePoisha: 200000,
        billingCycle: SubscriptionBillingCycle.ANNUAL,
        annualDiscountBasisPoints: 1234,
      });

      expect(result.grossAmountPoisha).toBe(2509200);
      expect(result.discountPoisha).toBe(309635);
      expect(result.netStudentChargePoisha).toBe(2509200 - 309635);
      expect(Number.isInteger(result.discountPoisha)).toBe(true);
      expect(Number.isInteger(result.totalNetAmountPoisha)).toBe(true);
    });
  });

  describe('calculateProration Tests', () => {
    it('accurately calculates mid-cycle upgrade proration in pure integer minor units', () => {
      // 30 days total in cycle. 20 days remaining.
      // Old plan: 300,000 poisha/mo. New plan: 600,000 poisha/mo.
      // Unused old credit = round(300,000 * 20 / 30) = 200,000 poisha.
      // Prorated new charge = round(600,000 * 20 / 30) = 400,000 poisha.
      // Net charge = 400,000 - 200,000 = 200,000 poisha.
      const currentPeriodStart = new Date('2026-11-01T00:00:00Z');
      const currentPeriodEnd = new Date('2026-12-01T00:00:00Z'); // 30 days
      const asOfDate = new Date('2026-11-11T00:00:00Z'); // 20 days remaining

      const proration = calculateProration({
        currentPeriodStart,
        currentPeriodEnd,
        asOfDate,
        oldMonthlyPoisha: 300000,
        newMonthlyPoisha: 600000,
      });

      expect(proration.totalDaysInCycle).toBe(30);
      expect(proration.remainingDays).toBe(20);
      expect(proration.unusedOldCreditPoisha).toBe(200000);
      expect(proration.proratedNewChargePoisha).toBe(400000);
      expect(proration.netProratedChargePoisha).toBe(200000);

      expect(Number.isInteger(proration.unusedOldCreditPoisha)).toBe(true);
      expect(Number.isInteger(proration.proratedNewChargePoisha)).toBe(true);
      expect(Number.isInteger(proration.netProratedChargePoisha)).toBe(true);
    });

    it('returns zero net charge if upgraded on the final day of the cycle', () => {
      const currentPeriodStart = new Date('2026-11-01T00:00:00Z');
      const currentPeriodEnd = new Date('2026-12-01T00:00:00Z');
      const asOfDate = new Date('2026-12-01T00:00:00Z'); // 0 days remaining

      const proration = calculateProration({
        currentPeriodStart,
        currentPeriodEnd,
        asOfDate,
        oldMonthlyPoisha: 300000,
        newMonthlyPoisha: 600000,
      });

      expect(proration.remainingDays).toBe(0);
      expect(proration.unusedOldCreditPoisha).toBe(0);
      expect(proration.proratedNewChargePoisha).toBe(0);
      expect(proration.netProratedChargePoisha).toBe(0);
    });
  });
});
