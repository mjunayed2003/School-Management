import type { GradeScaleRowItem } from './grading.types.js';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Pure validator function that checks grade scale rows for:
 * 1. Range ordering (minPercentage <= maxPercentage)
 * 2. Overlapping ranges
 * 3. Range coverage gaps (must continuously cover 0.00% to 100.00% without gaps)
 */
export function validateGradeScaleRows(rows: GradeScaleRowItem[]): ValidationResult {
  const errors: string[] = [];

  if (!rows || rows.length === 0) {
    return { isValid: false, errors: ['Grade scale must contain at least one row'] };
  }

  // 1. Basic row sanity
  let index = 1;
  for (const row of rows) {
    if (row.minPercentage < 0 || row.maxPercentage > 10000) {
      errors.push(
        `Row ${index} (${row.letter}): Percentages must be between 0 (0.00%) and 10000 (100.00%)`,
      );
    }
    if (row.minPercentage > row.maxPercentage) {
      errors.push(
        `Row ${index} (${row.letter}): minPercentage (${row.minPercentage}) exceeds maxPercentage (${row.maxPercentage})`,
      );
    }
    if (!row.letter || row.letter.trim().length === 0) {
      errors.push(`Row ${index}: Grade letter is required`);
    }
    if (row.gradePoint < 0) {
      errors.push(`Row ${index} (${row.letter}): Grade point cannot be negative`);
    }
    index++;
  }

  if (errors.length > 0) {
    return { isValid: false, errors };
  }

  // 2. Sort rows by minPercentage ascending
  const sorted = [...rows].sort((a, b) => a.minPercentage - b.minPercentage);

  // 3. Lowest min must be 0
  const first = sorted[0];
  if (!first || first.minPercentage !== 0) {
    errors.push(
      `Grade scale range must start at 0 (0.00%), but begins at ${first ? first.minPercentage : 'empty'}`,
    );
  }

  // 4. Check for overlaps and gaps
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];

    if (prev && curr) {
      if (curr.minPercentage <= prev.maxPercentage) {
        errors.push(
          `Overlapping range detected between '${prev.letter}' (${prev.minPercentage}-${prev.maxPercentage}) and '${curr.letter}' (${curr.minPercentage}-${curr.maxPercentage})`,
        );
      } else if (curr.minPercentage > prev.maxPercentage + 1) {
        errors.push(
          `Gap detected between '${prev.letter}' (max: ${prev.maxPercentage}) and '${curr.letter}' (min: ${curr.minPercentage}). Gap range: ${prev.maxPercentage + 1} to ${curr.minPercentage - 1}`,
        );
      }
    }
  }

  // 5. Highest max must be 10000 (100.00%)
  const last = sorted[sorted.length - 1];
  if (!last || last.maxPercentage !== 10000) {
    errors.push(
      `Grade scale range must end at 10000 (100.00%), but ends at ${last ? last.maxPercentage : 'empty'}`,
    );
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}
