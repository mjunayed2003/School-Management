import { FixedPoint } from './fixed-point.js';
import type {
  GradeScaleDefinition,
  GradeScaleRowItem,
  GradingPolicyDefinition,
  SubjectCalculationResult,
  SubjectScoreInput,
} from './grading.types.js';

/**
 * Pure function to calculate subject-level grade, grade point, and pass/fail status.
 * All arithmetic is integer hundredths safe (zero floating point inaccuracies).
 */
export function calculateSubjectResult(
  input: SubjectScoreInput,
  policy: GradingPolicyDefinition,
  scale: GradeScaleDefinition,
): SubjectCalculationResult {
  const failedComponents: string[] = [];
  let totalMaxMarks = 0;
  let totalObtainedMarks = 0;
  let isAbsent = false;
  let isWithheld = false;
  let exemptCount = 0;

  for (const comp of input.components) {
    if (comp.isExempt) {
      exemptCount++;
      continue;
    }

    if (comp.isAbsent) {
      isAbsent = true;
    }
    if (comp.isWithheld) {
      isWithheld = true;
    }

    totalMaxMarks += comp.maxMarks;
    totalObtainedMarks += isAbsent ? 0 : comp.obtainedMarks;

    // Component-level pass check
    if (policy.componentPassRequired && comp.passMarks !== undefined && !isAbsent) {
      if (comp.obtainedMarks < comp.passMarks) {
        failedComponents.push(comp.name);
      }
    }
  }

  const isExempt = exemptCount === input.components.length && input.components.length > 0;

  // Calculate percentage in hundredths (0 to 10000 = 0.00% to 100.00%)
  const percentage =
    totalMaxMarks > 0
      ? FixedPoint.calculatePercentage(totalObtainedMarks, totalMaxMarks, policy.roundingRule)
      : 0;

  // Find matching row in grade scale
  const matchedRow = findMatchingGradeRow(percentage, scale.rows);

  // Subject is passed if:
  // 1. Not absent
  // 2. Not withheld
  // 3. Passed all required components
  // 4. Percentage is at or above policy pass mark
  // 5. Matched scale row is not a fail row
  const hasComponentFailure = failedComponents.length > 0;
  const isBelowPassMark = percentage < policy.passMarkPercentage;
  const isRowFail = Boolean(matchedRow?.isFail);

  const isPass =
    !isAbsent && !isWithheld && !hasComponentFailure && !isBelowPassMark && !isRowFail && !isExempt;

  // If failed, assign the fail row from the scale (or F / 0 GP)
  let letter = matchedRow?.letter || 'F';
  let gradePoint = matchedRow?.gradePoint || 0;

  if (!isPass && !isExempt) {
    const failRow = scale.rows.find((r) => r.isFail) || { letter: 'F', gradePoint: 0 };
    letter = failRow.letter;
    gradePoint = failRow.gradePoint;
  }

  return {
    subjectId: input.subjectId,
    name: input.name,
    isOptional: Boolean(input.isOptional),
    creditHours: input.creditHours ? FixedPoint.toHundredths(input.creditHours) : 100, // default 1.00 credit
    totalMaxMarks,
    totalObtainedMarks,
    percentage,
    letter,
    gradePoint,
    isPass,
    isAbsent,
    isWithheld,
    isExempt,
    failedComponents,
  };
}

/**
 * Finds the matching grade scale row for a percentage (in hundredths).
 */
export function findMatchingGradeRow(
  percentageHundredths: number,
  rows: GradeScaleRowItem[],
): GradeScaleRowItem | undefined {
  // If clamped to 100% or above, match the row with maxPercentage 10000
  if (percentageHundredths >= 10000) {
    return rows.find((r) => r.maxPercentage === 10000) || rows[0];
  }

  for (const row of rows) {
    if (percentageHundredths >= row.minPercentage && percentageHundredths <= row.maxPercentage) {
      return row;
    }
  }

  return rows.find((r) => r.isFail) || rows[rows.length - 1];
}
