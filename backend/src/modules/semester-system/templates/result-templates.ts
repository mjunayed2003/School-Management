export interface GradeScaleEntry {
  letterGrade: string;
  minPercentage: number;
  maxPercentage: number;
  gradePoint: number;
}

export const STANDARD_NU_GRADE_SCALE: GradeScaleEntry[] = [
  { letterGrade: 'A+', minPercentage: 80, maxPercentage: 100, gradePoint: 4.0 },
  { letterGrade: 'A', minPercentage: 75, maxPercentage: 79.999, gradePoint: 3.75 },
  { letterGrade: 'A-', minPercentage: 70, maxPercentage: 74.999, gradePoint: 3.5 },
  { letterGrade: 'B+', minPercentage: 65, maxPercentage: 69.999, gradePoint: 3.25 },
  { letterGrade: 'B', minPercentage: 60, maxPercentage: 64.999, gradePoint: 3.0 },
  { letterGrade: 'B-', minPercentage: 55, maxPercentage: 59.999, gradePoint: 2.75 },
  { letterGrade: 'C+', minPercentage: 50, maxPercentage: 54.999, gradePoint: 2.5 },
  { letterGrade: 'C', minPercentage: 45, maxPercentage: 49.999, gradePoint: 2.25 },
  { letterGrade: 'D', minPercentage: 40, maxPercentage: 44.999, gradePoint: 2.0 },
  { letterGrade: 'F', minPercentage: 0, maxPercentage: 39.999, gradePoint: 0.0 },
];

/**
 * BTEB (Bangladesh Technical Education Board) 8-Semester CGPA Weighting Coefficients:
 * 1st Sem: 5%, 2nd Sem: 5%, 3rd Sem: 10%, 4th Sem: 10%,
 * 5th Sem: 15%, 6th Sem: 15%, 7th Sem: 20%, 8th Sem: 20%
 */
export const BTEB_SEMESTER_WEIGHTS: Record<number, number> = {
  1: 0.05,
  2: 0.05,
  3: 0.1,
  4: 0.1,
  5: 0.15,
  6: 0.15,
  7: 0.2,
  8: 0.2,
};

export function lookupGradePoint(
  percentage: number,
  scale = STANDARD_NU_GRADE_SCALE,
): { letterGrade: string; gradePoint: number } {
  const rounded = Math.round(percentage * 100) / 100;
  for (const entry of scale) {
    if (rounded >= entry.minPercentage) {
      return { letterGrade: entry.letterGrade, gradePoint: entry.gradePoint };
    }
  }
  return { letterGrade: 'F', gradePoint: 0.0 };
}
