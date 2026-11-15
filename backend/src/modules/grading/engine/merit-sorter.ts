import type { OverallStudentResult, TieBreakerRule } from './grading.types.js';

/**
 * Pure function to sort and rank students according to configured tie-breaker rules.
 */
export function sortStudentMerit(
  students: OverallStudentResult[],
  tieBreakerRules: TieBreakerRule[] = [
    'GPA_DESC',
    'TOTAL_MARKS_DESC',
    'COMPULSORY_MARKS_DESC',
    'ROLL_ASC',
  ],
): OverallStudentResult[] {
  const sorted = [...students].sort((a, b) => {
    // 1. Passed students always precede Failed students
    if (a.isPass && !b.isPass) return -1;
    if (!a.isPass && b.isPass) return 1;

    // 2. Apply tie breaker criteria in order
    for (const rule of tieBreakerRules) {
      const diff = compareByRule(a, b, rule);
      if (diff !== 0) {
        return diff;
      }
    }

    return 0;
  });

  // Assign merit positions
  let currentRank = 1;
  for (let i = 0; i < sorted.length; i++) {
    const curr = sorted[i];
    const prev = i > 0 ? sorted[i - 1] : undefined;

    if (curr) {
      if (prev && areStudentsTied(prev, curr, tieBreakerRules)) {
        curr.meritPosition = prev.meritPosition;
      } else {
        curr.meritPosition = currentRank;
      }
    }
    currentRank++;
  }

  return sorted;
}

function compareByRule(
  a: OverallStudentResult,
  b: OverallStudentResult,
  rule: TieBreakerRule,
): number {
  switch (rule) {
    case 'GPA_DESC':
      return b.gpa - a.gpa;
    case 'TOTAL_MARKS_DESC':
      return b.totalObtainedMarks - a.totalObtainedMarks;
    case 'COMPULSORY_MARKS_DESC':
      return b.compulsoryObtainedMarks - a.compulsoryObtainedMarks;
    case 'ROLL_ASC': {
      const rollA =
        typeof a.rollNumber === 'number'
          ? a.rollNumber
          : parseInt(String(a.rollNumber || '0'), 10) || 0;
      const rollB =
        typeof b.rollNumber === 'number'
          ? b.rollNumber
          : parseInt(String(b.rollNumber || '0'), 10) || 0;
      return rollA - rollB;
    }
    default:
      return 0;
  }
}

function areStudentsTied(
  a: OverallStudentResult,
  b: OverallStudentResult,
  rules: TieBreakerRule[],
): boolean {
  if (a.isPass !== b.isPass) return false;
  for (const rule of rules) {
    if (compareByRule(a, b, rule) !== 0) {
      return false;
    }
  }
  return true;
}
