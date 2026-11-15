import type { GradeScaleDefinition } from './grading.types.js';

export type { GradeScaleDefinition };

/**
 * Standard Bangladesh National Curriculum GPA 5.0 scale
 * Used across Primary (PECE), Junior (JSC), Secondary (SSC), and Higher Secondary (HSC).
 */
export const BANGLADESH_GPA_5_PRESET: GradeScaleDefinition = {
  name: 'Bangladesh National Curriculum GPA 5.0',
  scaleType: 'GPA_5',
  rows: [
    {
      minPercentage: 8000,
      maxPercentage: 10000,
      letter: 'A+',
      gradePoint: 500,
      isFail: false,
      description: 'Outstanding',
    },
    {
      minPercentage: 7000,
      maxPercentage: 7999,
      letter: 'A',
      gradePoint: 400,
      isFail: false,
      description: 'Excellent',
    },
    {
      minPercentage: 6000,
      maxPercentage: 6999,
      letter: 'A-',
      gradePoint: 350,
      isFail: false,
      description: 'Very Good',
    },
    {
      minPercentage: 5000,
      maxPercentage: 5999,
      letter: 'B',
      gradePoint: 300,
      isFail: false,
      description: 'Good',
    },
    {
      minPercentage: 4000,
      maxPercentage: 4999,
      letter: 'C',
      gradePoint: 200,
      isFail: false,
      description: 'Satisfactory',
    },
    {
      minPercentage: 3300,
      maxPercentage: 3999,
      letter: 'D',
      gradePoint: 100,
      isFail: false,
      description: 'Pass',
    },
    {
      minPercentage: 0,
      maxPercentage: 3299,
      letter: 'F',
      gradePoint: 0,
      isFail: true,
      description: 'Fail',
    },
  ],
};

/**
 * Standard UGC Bangladesh University & Polytechnic CGPA 4.0 scale
 */
export const UGC_CGPA_4_PRESET: GradeScaleDefinition = {
  name: 'UGC Standard CGPA 4.0',
  scaleType: 'CGPA_4',
  rows: [
    {
      minPercentage: 8000,
      maxPercentage: 10000,
      letter: 'A+',
      gradePoint: 400,
      isFail: false,
      description: 'Outstanding',
    },
    {
      minPercentage: 7500,
      maxPercentage: 7999,
      letter: 'A',
      gradePoint: 375,
      isFail: false,
      description: 'Excellent',
    },
    {
      minPercentage: 7000,
      maxPercentage: 7499,
      letter: 'A-',
      gradePoint: 350,
      isFail: false,
      description: 'Very Good',
    },
    {
      minPercentage: 6500,
      maxPercentage: 6999,
      letter: 'B+',
      gradePoint: 325,
      isFail: false,
      description: 'Good',
    },
    {
      minPercentage: 6000,
      maxPercentage: 6499,
      letter: 'B',
      gradePoint: 300,
      isFail: false,
      description: 'Satisfactory',
    },
    {
      minPercentage: 5500,
      maxPercentage: 5999,
      letter: 'B-',
      gradePoint: 275,
      isFail: false,
      description: 'Above Average',
    },
    {
      minPercentage: 5000,
      maxPercentage: 5499,
      letter: 'C+',
      gradePoint: 250,
      isFail: false,
      description: 'Average',
    },
    {
      minPercentage: 4500,
      maxPercentage: 4999,
      letter: 'C',
      gradePoint: 225,
      isFail: false,
      description: 'Below Average',
    },
    {
      minPercentage: 4000,
      maxPercentage: 4499,
      letter: 'D',
      gradePoint: 200,
      isFail: false,
      description: 'Pass',
    },
    {
      minPercentage: 0,
      maxPercentage: 3999,
      letter: 'F',
      gradePoint: 0,
      isFail: true,
      description: 'Fail',
    },
  ],
};

/**
 * Simple Pass / Fail Percentage scale
 */
export const PERCENTAGE_ONLY_PRESET: GradeScaleDefinition = {
  name: 'Percentage Pass/Fail Scale',
  scaleType: 'PERCENTAGE',
  rows: [
    {
      minPercentage: 3300,
      maxPercentage: 10000,
      letter: 'PASS',
      gradePoint: 100,
      isFail: false,
      description: 'Pass',
    },
    {
      minPercentage: 0,
      maxPercentage: 3299,
      letter: 'FAIL',
      gradePoint: 0,
      isFail: true,
      description: 'Fail',
    },
  ],
};

export const GRADE_SCALE_PRESETS: Record<string, GradeScaleDefinition> = {
  GPA_5: BANGLADESH_GPA_5_PRESET,
  CGPA_4: UGC_CGPA_4_PRESET,
  PERCENTAGE: PERCENTAGE_ONLY_PRESET,
};
