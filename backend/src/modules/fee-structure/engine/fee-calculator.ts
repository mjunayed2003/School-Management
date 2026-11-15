import {
  FeeCalculationBreakdown,
  FeeCalculationContext,
  FeePlanItemInput,
  FeeRoundingRule,
  ItemizedFeeItem,
  AppliedDiscount,
  AppliedLateFine,
} from './fee-engine.types.js';

/**
 * Divides numerator by denominator according to the specified rounding rule.
 * Pure BigInt arithmetic with zero floats.
 */
export function divideRound(
  numerator: bigint,
  denominator: bigint,
  rule: FeeRoundingRule = 'HALF_UP',
): bigint {
  if (denominator === 0n) return 0n;
  if (numerator === 0n) return 0n;

  if (rule === 'FLOOR') {
    return numerator / denominator;
  }
  if (rule === 'CEIL') {
    return (numerator + denominator - 1n) / denominator;
  }
  // HALF_UP:
  return (numerator + denominator / 2n) / denominator;
}

/**
 * Calculates calendar days difference between dateA and dateB (dateA - dateB).
 */
export function getCalendarDaysDiff(dateA: Date, dateB: Date): number {
  const utcA = Date.UTC(dateA.getUTCFullYear(), dateA.getUTCMonth(), dateA.getUTCDate());
  const utcB = Date.UTC(dateB.getUTCFullYear(), dateB.getUTCMonth(), dateB.getUTCDate());
  return Math.floor((utcA - utcB) / (1000 * 60 * 60 * 24));
}

/**
 * Calculates student fees deterministically given the context.
 * Pure function with no database calls, no network, and no floating-point math.
 */
export function calculateStudentFees(context: FeeCalculationContext): FeeCalculationBreakdown {
  const { student, feePlan, roundingRule = 'HALF_UP' } = context;

  // 1. Filter and match fee plan items for the student.
  // Group by feeHeadId to select the most specific matching rule if multiple exist.
  const candidatesByHead = new Map<
    string,
    Array<{ item: FeePlanItemInput; specificity: number }>
  >();

  for (const item of feePlan.items) {
    // Check level match (if specified on item, must match student's level)
    if (item.levelId && item.levelId !== student.levelId) {
      continue;
    }
    // Check student category match (if specified on item)
    if (item.studentCategoryId && item.studentCategoryId !== student.studentCategoryId) {
      continue;
    }
    // Check subject group match (if specified on item)
    if (item.subjectGroupId && item.subjectGroupId !== student.subjectGroupId) {
      continue;
    }
    // Check shift match (if specified on item)
    if (item.shiftId && item.shiftId !== student.shiftId) {
      continue;
    }

    // Specificity score: higher score is more specific
    let specificity = 0;
    if (item.studentCategoryId) specificity += 8;
    if (item.subjectGroupId) specificity += 4;
    if (item.shiftId) specificity += 2;
    if (item.levelId) specificity += 1;

    const list = candidatesByHead.get(item.feeHeadId) ?? [];
    list.push({ item, specificity });
    candidatesByHead.set(item.feeHeadId, list);
  }

  // Pick the highest specificity item per feeHeadId
  const selectedItems: FeePlanItemInput[] = [];
  for (const candidates of candidatesByHead.values()) {
    candidates.sort((a, b) => b.specificity - a.specificity);
    const chosen = candidates[0];
    if (chosen) {
      selectedItems.push(chosen.item);
    }
  }

  // Compute gross total and initial itemized list
  let grossAmount = 0n;
  const items: ItemizedFeeItem[] = [];
  const headGrossMap = new Map<string, bigint>();

  for (const item of selectedItems) {
    grossAmount += item.amount;
    items.push({
      feeHeadId: item.feeHeadId,
      feeHeadName: item.feeHeadName,
      feeHeadCode: item.feeHeadCode,
      grossAmount: item.amount,
      discountAmount: 0n,
      netAmount: item.amount,
    });
    headGrossMap.set(item.feeHeadId, (headGrossMap.get(item.feeHeadId) ?? 0n) + item.amount);
  }

  // 2. Evaluate discount rules
  const appliedDiscounts: AppliedDiscount[] = [];
  let remainingGross = grossAmount;

  if (feePlan.discountRules && feePlan.discountRules.length > 0 && remainingGross > 0n) {
    // Sort rules by priority ascending (1 is highest priority)
    const sortedRules = [...feePlan.discountRules].sort((a, b) => a.priority - b.priority);

    for (const rule of sortedRules) {
      if (remainingGross <= 0n) break;

      // Condition 1: SIBLING discount requires minimum siblings
      if (rule.category === 'SIBLING') {
        const minSiblings = rule.minSiblings ?? 1;
        const studentSiblings = student.siblingCount ?? 0;
        if (studentSiblings < minSiblings) {
          continue;
        }
      }

      // Condition 2: Category waiver requires student category match
      if (rule.studentCategoryId && rule.studentCategoryId !== student.studentCategoryId) {
        continue;
      }

      // Determine applicable base amount for this rule
      let applicableBase = 0n;
      if (rule.applicableFeeHeadIds && rule.applicableFeeHeadIds.length > 0) {
        for (const headId of rule.applicableFeeHeadIds) {
          applicableBase += headGrossMap.get(headId) ?? 0n;
        }
      } else {
        applicableBase = grossAmount;
      }

      if (applicableBase <= 0n) continue;

      // Calculate discount amount
      let discountAmount = 0n;
      if (rule.discountType === 'PERCENT') {
        // discountValue is in hundredths of percent: e.g. 1000n = 10.00% (1000 / 10000)
        discountAmount = divideRound(applicableBase * rule.discountValue, 10000n, roundingRule);
      } else {
        // FIXED in poisha
        discountAmount = rule.discountValue;
      }

      // Cannot discount more than the applicable base or more than the remaining total gross
      if (discountAmount > applicableBase) {
        discountAmount = applicableBase;
      }
      if (discountAmount > remainingGross) {
        discountAmount = remainingGross;
      }

      if (discountAmount > 0n) {
        let reason = `Applied ${rule.name}`;
        if (rule.category === 'SIBLING') {
          reason += ` (${student.siblingCount} siblings enrolled)`;
        }

        appliedDiscounts.push({
          ruleId: rule.id,
          name: rule.name,
          code: rule.code,
          category: rule.category,
          discountType: rule.discountType,
          discountValue: rule.discountValue,
          amount: discountAmount,
          reason,
        });

        remainingGross -= discountAmount;

        // If rule is exclusive (not stackable), stop applying further discounts
        if (!rule.isStackable) {
          break;
        }
      }
    }
  }

  const totalDiscountAmount = grossAmount - remainingGross;
  const netBeforeFines = remainingGross >= 0n ? remainingGross : 0n;

  // Pro-rate discount across itemized items for reporting if gross > 0
  if (totalDiscountAmount > 0n && grossAmount > 0n) {
    let distributedDiscount = 0n;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item) continue;
      if (i === items.length - 1) {
        // Remainder to avoid rounding drift
        item.discountAmount = totalDiscountAmount - distributedDiscount;
      } else {
        item.discountAmount = divideRound(
          totalDiscountAmount * item.grossAmount,
          grossAmount,
          roundingRule,
        );
        distributedDiscount += item.discountAmount;
      }
      item.netAmount =
        item.grossAmount >= item.discountAmount ? item.grossAmount - item.discountAmount : 0n;
    }
  }

  // 3. Evaluate late fine rules
  const appliedLateFines: AppliedLateFine[] = [];
  let totalFineAmount = 0n;

  if (
    context.dueDate &&
    context.paymentDate &&
    feePlan.lateFineRules &&
    feePlan.lateFineRules.length > 0
  ) {
    const due = typeof context.dueDate === 'string' ? new Date(context.dueDate) : context.dueDate;
    const payment =
      typeof context.paymentDate === 'string' ? new Date(context.paymentDate) : context.paymentDate;

    const daysLate = getCalendarDaysDiff(payment, due);

    if (daysLate > 0) {
      for (const rule of feePlan.lateFineRules) {
        if (daysLate <= rule.graceDays) {
          continue;
        }

        const chargeableDays = daysLate - rule.graceDays;
        let fine = 0n;

        if (rule.fineType === 'PER_DAY') {
          fine = BigInt(chargeableDays) * rule.amount;
        } else {
          fine = rule.amount;
        }

        let capped = false;
        if (rule.maxFineCap && fine > rule.maxFineCap) {
          fine = rule.maxFineCap;
          capped = true;
        }

        if (fine > 0n) {
          appliedLateFines.push({
            ruleId: rule.id,
            name: rule.name,
            fineType: rule.fineType,
            daysLate,
            chargeableDays,
            rate: rule.amount,
            amount: fine,
            capped,
          });
          totalFineAmount += fine;
        }
      }
    }
  }

  const netAmount = netBeforeFines + totalFineAmount;

  return {
    feePlanId: feePlan.id,
    feePlanCode: feePlan.code,
    feePlanVersion: feePlan.version,
    studentId: student.studentId,
    currency: 'BDT',
    items,
    grossAmount,
    discounts: appliedDiscounts,
    totalDiscountAmount,
    netBeforeFines,
    lateFines: appliedLateFines,
    totalFineAmount,
    netAmount: netAmount >= 0n ? netAmount : 0n,
  };
}
