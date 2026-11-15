/**
 * Fixed-point arithmetic utility for safe integer hundredths math.
 * 1.00 mark/point = 100 hundredths.
 * 80.50% = 8050 hundredths.
 *
 * Eliminates floating point inaccuracies (e.g. 0.1 + 0.2 !== 0.3).
 */

export type RoundingRuleType = 'HALF_UP' | 'FLOOR' | 'CEIL' | 'NONE';

export class FixedPoint {
  /**
   * Convert floating point or string representation to integer hundredths.
   * e.g., 80.5 -> 8050, "33.33" -> 3333
   */
  static toHundredths(val: number | string): number {
    if (typeof val === 'string') {
      const parsed = parseFloat(val.trim());
      if (Number.isNaN(parsed)) return 0;
      return Math.round((parsed + Number.EPSILON) * 100);
    }
    return Math.round((val + Number.EPSILON) * 100);
  }

  /**
   * Convert integer hundredths back to a formatted number.
   * e.g., 8050 -> 80.5
   */
  static fromHundredths(hundredths: number): number {
    return hundredths / 100;
  }

  /**
   * Safely rounds an integer value or fraction according to rounding rules.
   */
  static round(val: number, rule: RoundingRuleType = 'HALF_UP'): number {
    switch (rule) {
      case 'FLOOR':
        return Math.floor(val);
      case 'CEIL':
        return Math.ceil(val);
      case 'HALF_UP':
        return Math.round(val);
      case 'NONE':
      default:
        return val;
    }
  }

  /**
   * Performs integer hundredths division with specified rounding rule.
   * Computes (numerator * 100 / denominator) rounded.
   * Result is in integer hundredths.
   */
  static divideHundredths(
    numeratorHundredths: number,
    denominatorHundredths: number,
    rule: RoundingRuleType = 'HALF_UP',
  ): number {
    if (denominatorHundredths === 0) return 0;
    const raw = (numeratorHundredths * 100) / denominatorHundredths;
    return this.round(raw, rule);
  }

  /**
   * Calculates percentage in integer hundredths (0 to 10000 = 0.00% to 100.00%).
   * obtained and total are in hundredths.
   */
  static calculatePercentage(
    obtainedHundredths: number,
    totalHundredths: number,
    rule: RoundingRuleType = 'HALF_UP',
  ): number {
    if (totalHundredths <= 0) return 0;
    // (obtained / total) * 10000
    const raw = (obtainedHundredths * 10000) / totalHundredths;
    return Math.min(10000, Math.max(0, this.round(raw, rule)));
  }
}
