import { describe, expect, it } from 'vitest';
import {
  BANGLADESH_GPA_5_PRESET,
  calculateOverallResult,
  calculateSubjectResult,
  FixedPoint,
  type GradeScaleDefinition,
  type GradingPolicyDefinition,
  sortStudentMerit,
  type SubjectScoreInput,
  UGC_CGPA_4_PRESET,
  validateGradeScaleRows,
} from '../engine/index.js';

describe('Grading Pure Calculation Engine (backend/src/modules/grading/engine)', () => {
  // Standard test policy using Bangladesh GPA 5.0
  const standardPolicy: GradingPolicyDefinition = {
    name: 'National Curriculum SSC Policy',
    code: 'POL-SSC',
    version: 1,
    isLocked: false,
    passMarkPercentage: 3300, // 33.00%
    componentPassRequired: true,
    failAnySubjectFailsAll: true,
    optionalSubjectRule: {
      enabled: true,
      bonusThresholdGradePoint: 200, // 2.00
      failingOptionalFailsOverall: false,
    },
    creditWeighted: false,
    roundingRule: 'HALF_UP',
    decimalPlaces: 2,
    tieBreakerRules: ['GPA_DESC', 'TOTAL_MARKS_DESC', 'COMPULSORY_MARKS_DESC', 'ROLL_ASC'],
  };

  // ============================================================================
  // 1. Boundary Values (Table-Driven)
  // ============================================================================
  describe('1. Table-Driven Boundary Value Tests (Bangladesh GPA 5.0 Scale)', () => {
    const boundaryCases = [
      {
        score: 100.0,
        expectedLetter: 'A+',
        expectedGP: 500,
        expectedPass: true,
        desc: '100% maximum',
      },
      {
        score: 80.0,
        expectedLetter: 'A+',
        expectedGP: 500,
        expectedPass: true,
        desc: '80.00% lower boundary of A+',
      },
      {
        score: 79.99,
        expectedLetter: 'A',
        expectedGP: 400,
        expectedPass: true,
        desc: '79.99% upper boundary of A',
      },
      {
        score: 70.0,
        expectedLetter: 'A',
        expectedGP: 400,
        expectedPass: true,
        desc: '70.00% lower boundary of A',
      },
      {
        score: 69.99,
        expectedLetter: 'A-',
        expectedGP: 350,
        expectedPass: true,
        desc: '69.99% upper boundary of A-',
      },
      {
        score: 60.0,
        expectedLetter: 'A-',
        expectedGP: 350,
        expectedPass: true,
        desc: '60.00% lower boundary of A-',
      },
      {
        score: 59.99,
        expectedLetter: 'B',
        expectedGP: 300,
        expectedPass: true,
        desc: '59.99% upper boundary of B',
      },
      {
        score: 50.0,
        expectedLetter: 'B',
        expectedGP: 300,
        expectedPass: true,
        desc: '50.00% lower boundary of B',
      },
      {
        score: 49.99,
        expectedLetter: 'C',
        expectedGP: 200,
        expectedPass: true,
        desc: '49.99% upper boundary of C',
      },
      {
        score: 40.0,
        expectedLetter: 'C',
        expectedGP: 200,
        expectedPass: true,
        desc: '40.00% lower boundary of C',
      },
      {
        score: 39.99,
        expectedLetter: 'D',
        expectedGP: 100,
        expectedPass: true,
        desc: '39.99% upper boundary of D',
      },
      {
        score: 33.0,
        expectedLetter: 'D',
        expectedGP: 100,
        expectedPass: true,
        desc: '33.00% passing threshold boundary',
      },
      {
        score: 32.99,
        expectedLetter: 'F',
        expectedGP: 0,
        expectedPass: false,
        desc: '32.99% fail boundary',
      },
      {
        score: 0.0,
        expectedLetter: 'F',
        expectedGP: 0,
        expectedPass: false,
        desc: '0.00% absolute minimum',
      },
    ];

    boundaryCases.forEach(({ score, expectedLetter, expectedGP, expectedPass, desc }) => {
      it(`evaluates ${score}% -> ${expectedLetter} (${expectedGP / 100}) [${desc}]`, () => {
        const input: SubjectScoreInput = {
          subjectId: 'sub-test',
          name: 'Mathematics',
          components: [
            {
              componentId: 'comp-1',
              name: 'Theory',
              maxMarks: 10000, // 100.00
              obtainedMarks: Math.round(score * 100),
              passMarks: 3300,
            },
          ],
        };

        const result = calculateSubjectResult(input, standardPolicy, BANGLADESH_GPA_5_PRESET);
        expect(result.letter).toBe(expectedLetter);
        expect(result.gradePoint).toBe(expectedGP);
        expect(result.isPass).toBe(expectedPass);
      });
    });
  });

  // ============================================================================
  // 2. Floating-Point Traps Prevention
  // ============================================================================
  describe('2. Floating-Point Traps & Precision Safe Arithmetic', () => {
    it('prevents IEEE 754 precision errors (e.g. 0.1 + 0.2) in component summation', () => {
      // In floating point: 33.1 + 66.2 = 99.29999999999999
      // In our integer hundredths: 3310 + 6620 = 9930 (exactly 99.30)
      const input: SubjectScoreInput = {
        subjectId: 'sub-trap',
        name: 'Science',
        components: [
          { componentId: 'c1', name: 'Written', maxMarks: 5000, obtainedMarks: 3310 },
          { componentId: 'c2', name: 'MCQ', maxMarks: 5000, obtainedMarks: 6620 },
        ],
      };

      const result = calculateSubjectResult(input, standardPolicy, BANGLADESH_GPA_5_PRESET);
      expect(result.totalObtainedMarks).toBe(9930); // 99.30%
      expect(result.percentage).toBe(9930);
      expect(result.letter).toBe('A+');
      expect(result.gradePoint).toBe(500);
    });

    it('accurately divides hundredths with configured rounding rules', () => {
      // 10 / 3 = 3.3333...
      const halfUp = FixedPoint.divideHundredths(1000, 300, 'HALF_UP');
      expect(halfUp).toBe(333); // 3.33

      const floor = FixedPoint.divideHundredths(1000, 300, 'FLOOR');
      expect(floor).toBe(333);

      const ceil = FixedPoint.divideHundredths(1000, 300, 'CEIL');
      expect(ceil).toBe(334);
    });
  });

  // ============================================================================
  // 3. Fail in One Subject -> Overall Fail & GPA 0.00
  // ============================================================================
  describe('3. Fail Rule: Failing Any Compulsory Subject', () => {
    it('forces overall GPA to 0.00 and status to FAIL if student fails even one compulsory subject', () => {
      // 5 compulsory subjects: 4 A+ (5.00) and 1 F (0.00)
      const subjectInputs: SubjectScoreInput[] = [
        {
          subjectId: 'sub-1',
          name: 'Bangla',
          isOptional: false,
          components: [{ componentId: 'c', name: 'Exam', maxMarks: 10000, obtainedMarks: 8500 }],
        },
        {
          subjectId: 'sub-2',
          name: 'English',
          isOptional: false,
          components: [{ componentId: 'c', name: 'Exam', maxMarks: 10000, obtainedMarks: 8200 }],
        },
        {
          subjectId: 'sub-3',
          name: 'General Science',
          isOptional: false,
          components: [{ componentId: 'c', name: 'Exam', maxMarks: 10000, obtainedMarks: 8000 }],
        },
        {
          subjectId: 'sub-4',
          name: 'Social Studies',
          isOptional: false,
          components: [{ componentId: 'c', name: 'Exam', maxMarks: 10000, obtainedMarks: 9000 }],
        },
        {
          subjectId: 'sub-5',
          name: 'Mathematics',
          isOptional: false,
          components: [{ componentId: 'c', name: 'Exam', maxMarks: 10000, obtainedMarks: 2500 }], // Failed (25%)
        },
      ];

      const subjectResults = subjectInputs.map((s) =>
        calculateSubjectResult(s, standardPolicy, BANGLADESH_GPA_5_PRESET),
      );

      const overall = calculateOverallResult(
        'student-1',
        subjectResults,
        standardPolicy,
        BANGLADESH_GPA_5_PRESET,
      );

      expect(overall.isPass).toBe(false);
      expect(overall.hasFailedCompulsory).toBe(true);
      expect(overall.gpa).toBe(0); // Strict GPA 0.00
      expect(overall.letterGrade).toBe('F');
      expect(overall.failedSubjectCount).toBe(1);
    });
  });

  // ============================================================================
  // 4. Optional (4th) Subject Bonus Calculation
  // ============================================================================
  describe('4. Optional / 4th Subject Bonus Rule (Bangladesh Board Standard)', () => {
    it('awards bonus grade points above 2.00 threshold from 4th subject towards GPA', () => {
      // 4 compulsory subjects: GPA = (4.00 + 4.00 + 4.00 + 4.00) = 16.00
      // 1 optional subject: A+ (5.00) -> Bonus = (5.00 - 2.00) = 3.00 bonus points
      // Total Grade Points = 16.00 + 3.00 = 19.00
      // Divisor is compulsory subjects count (4): 19.00 / 4 = 4.75 GPA!
      const subjectInputs: SubjectScoreInput[] = [
        {
          subjectId: 'c1',
          name: 'Bangla',
          isOptional: false,
          components: [{ componentId: 'c', name: 'Exam', maxMarks: 10000, obtainedMarks: 7500 }], // A (4.00)
        },
        {
          subjectId: 'c2',
          name: 'English',
          isOptional: false,
          components: [{ componentId: 'c', name: 'Exam', maxMarks: 10000, obtainedMarks: 7200 }], // A (4.00)
        },
        {
          subjectId: 'c3',
          name: 'Math',
          isOptional: false,
          components: [{ componentId: 'c', name: 'Exam', maxMarks: 10000, obtainedMarks: 7000 }], // A (4.00)
        },
        {
          subjectId: 'c4',
          name: 'Science',
          isOptional: false,
          components: [{ componentId: 'c', name: 'Exam', maxMarks: 10000, obtainedMarks: 7800 }], // A (4.00)
        },
        {
          subjectId: 'opt',
          name: 'Higher Math (4th Subject)',
          isOptional: true,
          components: [{ componentId: 'c', name: 'Exam', maxMarks: 10000, obtainedMarks: 8500 }], // A+ (5.00)
        },
      ];

      const subjectResults = subjectInputs.map((s) =>
        calculateSubjectResult(s, standardPolicy, BANGLADESH_GPA_5_PRESET),
      );

      const overall = calculateOverallResult(
        'student-1',
        subjectResults,
        standardPolicy,
        BANGLADESH_GPA_5_PRESET,
      );

      expect(overall.isPass).toBe(true);
      expect(overall.optionalBonusPoints).toBe(300); // 3.00 bonus points
      expect(overall.gpa).toBe(475); // 4.75 GPA!
    });

    it('caps GPA at scale maximum (5.00) even when bonus points push raw GPA beyond 5.00', () => {
      // 4 compulsory subjects with all A+ (5.00) -> 20.00
      // 1 optional with A+ (5.00) -> bonus 3.00 -> 23.00 / 4 = 5.75
      // Must be capped at 5.00!
      const subjectInputs: SubjectScoreInput[] = [
        {
          subjectId: 'c1',
          name: 'Sub 1',
          isOptional: false,
          components: [{ componentId: 'c', name: 'Exam', maxMarks: 10000, obtainedMarks: 9000 }],
        },
        {
          subjectId: 'c2',
          name: 'Sub 2',
          isOptional: false,
          components: [{ componentId: 'c', name: 'Exam', maxMarks: 10000, obtainedMarks: 9000 }],
        },
        {
          subjectId: 'opt',
          name: 'Opt',
          isOptional: true,
          components: [{ componentId: 'c', name: 'Exam', maxMarks: 10000, obtainedMarks: 9000 }],
        },
      ];

      const subjectResults = subjectInputs.map((s) =>
        calculateSubjectResult(s, standardPolicy, BANGLADESH_GPA_5_PRESET),
      );

      const overall = calculateOverallResult(
        'student-cap',
        subjectResults,
        standardPolicy,
        BANGLADESH_GPA_5_PRESET,
      );

      expect(overall.gpa).toBe(500); // Capped at 5.00 exactly
    });

    it('does not fail student if optional subject fails (awards 0 bonus points)', () => {
      const subjectInputs: SubjectScoreInput[] = [
        {
          subjectId: 'c1',
          name: 'Sub 1',
          isOptional: false,
          components: [{ componentId: 'c', name: 'Exam', maxMarks: 10000, obtainedMarks: 8000 }],
        },
        {
          subjectId: 'opt',
          name: 'Optional Fail',
          isOptional: true,
          components: [{ componentId: 'c', name: 'Exam', maxMarks: 10000, obtainedMarks: 2000 }], // F
        },
      ];

      const subjectResults = subjectInputs.map((s) =>
        calculateSubjectResult(s, standardPolicy, BANGLADESH_GPA_5_PRESET),
      );

      const overall = calculateOverallResult(
        'student-opt-fail',
        subjectResults,
        standardPolicy,
        BANGLADESH_GPA_5_PRESET,
      );

      expect(overall.isPass).toBe(true); // Still passes!
      expect(overall.hasFailedCompulsory).toBe(false);
      expect(overall.optionalBonusPoints).toBe(0);
      expect(overall.gpa).toBe(500);
    });
  });

  // ============================================================================
  // 5. Absent Student Handling
  // ============================================================================
  describe('5. Absent / Withheld / Exempt Handling', () => {
    it('marks absent student with 0 marks, F grade, and overall FAIL', () => {
      const input: SubjectScoreInput = {
        subjectId: 'sub-absent',
        name: 'Mathematics',
        components: [
          {
            componentId: 'comp-1',
            name: 'Theory',
            maxMarks: 10000,
            obtainedMarks: 8500, // Should be ignored because isAbsent is true
            isAbsent: true,
          },
        ],
      };

      const result = calculateSubjectResult(input, standardPolicy, BANGLADESH_GPA_5_PRESET);
      expect(result.isAbsent).toBe(true);
      expect(result.isPass).toBe(false);
      expect(result.totalObtainedMarks).toBe(0);
      expect(result.letter).toBe('F');
      expect(result.gradePoint).toBe(0);
    });

    it('fails subject if component marked as withheld', () => {
      const input: SubjectScoreInput = {
        subjectId: 'sub-withheld',
        name: 'Physics',
        components: [
          {
            componentId: 'comp-1',
            name: 'Theory',
            maxMarks: 10000,
            obtainedMarks: 8000,
            isWithheld: true,
          },
        ],
      };

      const result = calculateSubjectResult(input, standardPolicy, BANGLADESH_GPA_5_PRESET);
      expect(result.isWithheld).toBe(true);
      expect(result.isPass).toBe(false);
      expect(result.letter).toBe('F');
    });
  });

  // ============================================================================
  // 6. Credit-Weighted CGPA (University / Polytechnic Style)
  // ============================================================================
  describe('6. Credit-Weighted CGPA Calculation', () => {
    const universityPolicy: GradingPolicyDefinition = {
      name: 'Polytechnic / UGC CGPA 4.0 Policy',
      code: 'POL-UGC',
      version: 1,
      isLocked: false,
      passMarkPercentage: 4000, // 40.00% pass
      componentPassRequired: true,
      failAnySubjectFailsAll: true,
      optionalSubjectRule: {
        enabled: false,
        bonusThresholdGradePoint: 0,
        failingOptionalFailsOverall: false,
      },
      creditWeighted: true, // Credit weighting active!
      roundingRule: 'HALF_UP',
      decimalPlaces: 2,
      tieBreakerRules: ['GPA_DESC', 'TOTAL_MARKS_DESC'],
    };

    it('calculates exact credit-weighted CGPA across varied credit subjects', () => {
      // Course 1: 3.0 credits, score 82% -> A+ (4.00) -> 3.0 * 4.00 = 12.00
      // Course 2: 3.0 credits, score 72% -> A- (3.50) -> 3.0 * 3.50 = 10.50
      // Course 3: 1.5 credits (Lab), score 62% -> B (3.00) -> 1.5 * 3.00 = 4.50
      // Total Credits = 7.5
      // Total Weighted Points = 12.00 + 10.50 + 4.50 = 27.00
      // CGPA = 27.00 / 7.5 = 3.60!
      const subjects: SubjectScoreInput[] = [
        {
          subjectId: 'c1',
          name: 'Data Structures',
          creditHours: 3.0,
          components: [{ componentId: 't', name: 'Exam', maxMarks: 10000, obtainedMarks: 8200 }],
        },
        {
          subjectId: 'c2',
          name: 'Algorithms',
          creditHours: 3.0,
          components: [{ componentId: 't', name: 'Exam', maxMarks: 10000, obtainedMarks: 7200 }],
        },
        {
          subjectId: 'c3',
          name: 'Programming Lab',
          creditHours: 1.5,
          components: [{ componentId: 't', name: 'Exam', maxMarks: 10000, obtainedMarks: 6200 }],
        },
      ];

      const subjectResults = subjects.map((s) =>
        calculateSubjectResult(s, universityPolicy, UGC_CGPA_4_PRESET),
      );

      const overall = calculateOverallResult(
        'student-poly',
        subjectResults,
        universityPolicy,
        UGC_CGPA_4_PRESET,
      );

      expect(overall.isPass).toBe(true);
      expect(overall.gpa).toBe(360); // 3.60 CGPA!
    });
  });

  // ============================================================================
  // 7. Deterministic Tie-Breaking & Merit Ordering
  // ============================================================================
  describe('7. Tie-Breaking & Merit Positioning', () => {
    it('breaks ties sequentially by GPA, total marks, compulsory marks, and roll number', () => {
      // Student 1: GPA 5.00, Total 850 marks
      // Student 2: GPA 5.00, Total 820 marks
      // Student 3: GPA 4.75, Total 900 marks (higher total but lower GPA, so ranked after GPA 5.00s)
      // Student 4: GPA 5.00, Total 850 marks, Roll 10 (identical GPA and total to Student 1, broken by roll)
      // Student 5: Failed student (always ranked last)
      const students = [
        {
          studentId: 's3',
          rollNumber: 3,
          isPass: true,
          gpa: 475,
          totalObtainedMarks: 90000,
          compulsoryObtainedMarks: 80000,
        },
        {
          studentId: 's1',
          rollNumber: 25,
          isPass: true,
          gpa: 500,
          totalObtainedMarks: 85000,
          compulsoryObtainedMarks: 75000,
        },
        {
          studentId: 's2',
          rollNumber: 2,
          isPass: true,
          gpa: 500,
          totalObtainedMarks: 82000,
          compulsoryObtainedMarks: 72000,
        },
        {
          studentId: 's4',
          rollNumber: 10,
          isPass: true,
          gpa: 500,
          totalObtainedMarks: 85000,
          compulsoryObtainedMarks: 75000,
        },
        {
          studentId: 's5-fail',
          rollNumber: 1,
          isPass: false,
          gpa: 0,
          totalObtainedMarks: 40000,
          compulsoryObtainedMarks: 40000,
        },
      ] as any[];

      const ranked = sortStudentMerit(students, [
        'GPA_DESC',
        'TOTAL_MARKS_DESC',
        'COMPULSORY_MARKS_DESC',
        'ROLL_ASC',
      ]);

      // Order should be:
      // Rank 1: s4 (GPA 500, Total 85000, Roll 10)
      // Rank 2: s1 (GPA 500, Total 85000, Roll 25)
      // Rank 3: s2 (GPA 500, Total 82000, Roll 2)
      // Rank 4: s3 (GPA 475, Total 90000, Roll 3)
      // Rank 5: s5-fail (Failed)
      expect(ranked[0]!.studentId).toBe('s4');
      expect(ranked[0]!.meritPosition).toBe(1);

      expect(ranked[1]!.studentId).toBe('s1');
      expect(ranked[1]!.meritPosition).toBe(2);

      expect(ranked[2]!.studentId).toBe('s2');
      expect(ranked[2]!.meritPosition).toBe(3);

      expect(ranked[3]!.studentId).toBe('s3');
      expect(ranked[3]!.meritPosition).toBe(4);

      expect(ranked[4]!.studentId).toBe('s5-fail');
      expect(ranked[4]!.meritPosition).toBe(5);
    });
  });

  // ============================================================================
  // 8. Grade Scale Validation: Overlaps & Gaps Rejected
  // ============================================================================
  describe('8. Grade Scale Validation & Error Detection', () => {
    it('rejects grade scale with overlapping percentage ranges', () => {
      const overlappingRows = [
        { minPercentage: 7000, maxPercentage: 10000, letter: 'A', gradePoint: 400 },
        { minPercentage: 6000, maxPercentage: 7500, letter: 'B', gradePoint: 300 }, // Overlaps with 7000-7500!
        { minPercentage: 0, maxPercentage: 5999, letter: 'F', gradePoint: 0, isFail: true },
      ];

      const validation = validateGradeScaleRows(overlappingRows);
      expect(validation.isValid).toBe(false);
      expect(validation.errors.some((e) => e.includes('Overlapping range detected'))).toBe(true);
    });

    it('rejects grade scale with missing gaps in percentage coverage', () => {
      const gappedRows = [
        { minPercentage: 8000, maxPercentage: 10000, letter: 'A+', gradePoint: 500 },
        // Gap from 7000 to 7999 is missing!
        { minPercentage: 0, maxPercentage: 6999, letter: 'F', gradePoint: 0, isFail: true },
      ];

      const validation = validateGradeScaleRows(gappedRows);
      expect(validation.isValid).toBe(false);
      expect(validation.errors.some((e) => e.includes('Gap detected'))).toBe(true);
    });

    it('rejects grade scale not starting at 0% or ending at 100%', () => {
      const invalidBounds = [
        { minPercentage: 1000, maxPercentage: 9000, letter: 'A', gradePoint: 400 },
      ];

      const validation = validateGradeScaleRows(invalidBounds);
      expect(validation.isValid).toBe(false);
      expect(validation.errors.some((e) => e.includes('must start at 0'))).toBe(true);
      expect(validation.errors.some((e) => e.includes('must end at 10000'))).toBe(true);
    });

    it('accepts valid presets without any errors', () => {
      expect(validateGradeScaleRows(BANGLADESH_GPA_5_PRESET.rows).isValid).toBe(true);
      expect(validateGradeScaleRows(UGC_CGPA_4_PRESET.rows).isValid).toBe(true);
    });
  });
});
