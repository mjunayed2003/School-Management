import { FixedPoint } from './fixed-point.js';
import type {
  GradeScaleDefinition,
  GradingPolicyDefinition,
  OverallStudentResult,
  SubjectCalculationResult,
} from './grading.types.js';
import { findMatchingGradeRow } from './subject-calculator.js';

/**
 * Pure function to calculate overall student GPA / CGPA, pass/fail status, and letter grade.
 * Completely free of database access and floating point inaccuracies.
 */
export function calculateOverallResult(
  studentId: string,
  subjectResults: SubjectCalculationResult[],
  policy: GradingPolicyDefinition,
  scale: GradeScaleDefinition,
  rollNumber?: number | string,
): OverallStudentResult {
  const compulsory = subjectResults.filter((s) => !s.isOptional && !s.isExempt);
  const optional = subjectResults.filter((s) => s.isOptional && !s.isExempt);

  let totalMaxMarks = 0;
  let totalObtainedMarks = 0;
  let compulsoryObtainedMarks = 0;
  let failedSubjectCount = 0;
  let hasFailedCompulsory = false;

  for (const s of subjectResults) {
    if (s.isExempt) continue;

    totalMaxMarks += s.totalMaxMarks;
    totalObtainedMarks += s.totalObtainedMarks;

    if (!s.isOptional) {
      compulsoryObtainedMarks += s.totalObtainedMarks;
    }

    if (!s.isPass) {
      failedSubjectCount++;
      if (!s.isOptional) {
        hasFailedCompulsory = true;
      }
    }
  }

  // Calculate overall percentage across all non-exempt subjects
  const overallPercentage =
    totalMaxMarks > 0
      ? FixedPoint.calculatePercentage(totalObtainedMarks, totalMaxMarks, policy.roundingRule)
      : 0;

  // 1. Evaluate Fail Rules
  let isPass = true;
  if (hasFailedCompulsory && policy.failAnySubjectFailsAll) {
    isPass = false;
  }

  // If optional subject failed, check if policy specifies optional failure fails student
  const hasFailedOptional = optional.some((s) => !s.isPass);
  if (hasFailedOptional && policy.optionalSubjectRule.failingOptionalFailsOverall) {
    isPass = false;
  }

  // Find scale max and fail rows
  const maxScalePoint = Math.max(...scale.rows.map((r) => r.gradePoint));
  const failRow = scale.rows.find((r) => r.isFail) || { letter: 'F', gradePoint: 0 };

  // 2. If student failed overall, GPA is 0.00 and letter is F
  if (!isPass) {
    return {
      studentId,
      rollNumber,
      subjectResults,
      totalMaxMarks,
      totalObtainedMarks,
      compulsoryObtainedMarks,
      overallPercentage,
      gpa: 0,
      letterGrade: failRow.letter,
      isPass: false,
      hasFailedCompulsory,
      failedSubjectCount,
      compulsorySubjectCount: compulsory.length,
      optionalBonusPoints: 0,
    };
  }

  // 3. Compute GPA
  let gpaHundredths = 0;
  let optionalBonusPoints = 0;

  if (policy.creditWeighted) {
    // Credit-weighted calculation: sum(GP * creditHours) / sum(creditHours)
    let totalCreditWeightedPoints = 0;
    let totalCredits = 0;

    for (const s of subjectResults) {
      if (s.isExempt) continue;
      // creditHours is in hundredths (e.g. 300 = 3.0 credits)
      totalCreditWeightedPoints += s.gradePoint * s.creditHours;
      totalCredits += s.creditHours;
    }

    if (totalCredits > 0) {
      // (points * credit) / credits
      const rawGpa = totalCreditWeightedPoints / totalCredits;
      const rounded = FixedPoint.round(rawGpa, policy.roundingRule);
      gpaHundredths = Math.round(rounded);
    }
  } else {
    // Standard unweighted GPA with 4th (optional) subject bonus
    // Step A: Calculate optional subject bonus
    if (policy.optionalSubjectRule.enabled && optional.length > 0) {
      for (const opt of optional) {
        if (opt.isPass) {
          const excess = opt.gradePoint - policy.optionalSubjectRule.bonusThresholdGradePoint;
          if (excess > 0) {
            optionalBonusPoints += excess;
          }
        }
      }
    }

    // Step B: Sum compulsory grade points
    let compulsoryGradePointsTotal = 0;
    for (const comp of compulsory) {
      compulsoryGradePointsTotal += comp.gradePoint;
    }

    // Divisor is number of compulsory subjects
    const divisor = compulsory.length > 0 ? compulsory.length : subjectResults.length;
    if (divisor > 0) {
      const numerator = compulsoryGradePointsTotal + optionalBonusPoints;
      // Exact integer division with rounding
      const rawGpa = numerator / divisor;
      const rounded = FixedPoint.round(rawGpa, policy.roundingRule);
      gpaHundredths = Math.round(rounded);
    }

    // Cap GPA at maximum scale point (e.g. cannot exceed 5.00 / 500)
    if (gpaHundredths > maxScalePoint) {
      gpaHundredths = maxScalePoint;
    }
  }

  // 4. Overall Letter Grade
  // Match letter based on GPA or overall percentage
  const matchedRow = findMatchingGradeRow(overallPercentage, scale.rows);
  const letterGrade = matchedRow?.letter || 'PASS';

  return {
    studentId,
    rollNumber,
    subjectResults,
    totalMaxMarks,
    totalObtainedMarks,
    compulsoryObtainedMarks,
    overallPercentage,
    gpa: gpaHundredths,
    letterGrade,
    isPass: true,
    hasFailedCompulsory: false,
    failedSubjectCount,
    compulsorySubjectCount: compulsory.length,
    optionalBonusPoints,
  };
}
