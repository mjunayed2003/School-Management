import { z } from 'zod';
import { safeCodeString, safeUnicodeString } from '../../../core/validation/unicode-sanitizer.js';

// 1. Grade Scale Row DTO
export const gradeScaleRowDtoSchema = z
  .object({
    minPercentage: z.number().int().min(0).max(10000),
    maxPercentage: z.number().int().min(0).max(10000),
    letter: safeUnicodeString(1, 10),
    gradePoint: z.number().int().min(0).max(1000), // in hundredths, e.g. 500 = 5.00
    isFail: z.boolean().default(false),
    description: safeUnicodeString(1, 100).optional().nullable(),
  })
  .strict();

export type GradeScaleRowDto = z.infer<typeof gradeScaleRowDtoSchema>;

// 2. Grade Scale DTOs
export const createGradeScaleSchema = z
  .object({
    name: safeUnicodeString(1, 100),
    scaleType: z.enum(['GPA_5', 'CGPA_4', 'PERCENTAGE', 'CUSTOM']).default('GPA_5'),
    isDefault: z.boolean().default(false),
    rows: z.array(gradeScaleRowDtoSchema).min(1),
  })
  .strict();

export type CreateGradeScaleDto = z.infer<typeof createGradeScaleSchema>;

export const updateGradeScaleSchema = z
  .object({
    name: safeUnicodeString(1, 100).optional(),
    isDefault: z.boolean().optional(),
    rows: z.array(gradeScaleRowDtoSchema).min(1).optional(),
  })
  .strict();

export type UpdateGradeScaleDto = z.infer<typeof updateGradeScaleSchema>;

// 3. Grading Policy DTOs
export const optionalSubjectRuleSchema = z
  .object({
    enabled: z.boolean().default(true),
    bonusThresholdGradePoint: z.number().int().min(0).default(200), // 2.00
    failingOptionalFailsOverall: z.boolean().default(false),
  })
  .strict();

export const tieBreakerRuleEnum = z.enum([
  'GPA_DESC',
  'TOTAL_MARKS_DESC',
  'COMPULSORY_MARKS_DESC',
  'ROLL_ASC',
]);

export const createGradingPolicySchema = z
  .object({
    name: safeUnicodeString(1, 100),
    code: safeCodeString(1, 50),
    gradeScaleId: z.string().uuid(),
    description: safeUnicodeString(1, 255).optional().nullable(),
    passMarkPercentage: z.number().int().min(0).max(10000).default(3300), // 33.00%
    componentPassRequired: z.boolean().default(true),
    failAnySubjectFailsAll: z.boolean().default(true),
    optionalSubjectRule: optionalSubjectRuleSchema.default({
      enabled: true,
      bonusThresholdGradePoint: 200,
      failingOptionalFailsOverall: false,
    }),
    creditWeighted: z.boolean().default(false),
    roundingRule: z.enum(['HALF_UP', 'FLOOR', 'CEIL', 'NONE']).default('HALF_UP'),
    decimalPlaces: z.number().int().min(0).max(4).default(2),
    tieBreakerRules: z
      .array(tieBreakerRuleEnum)
      .default(['GPA_DESC', 'TOTAL_MARKS_DESC', 'COMPULSORY_MARKS_DESC', 'ROLL_ASC']),
    isDefault: z.boolean().default(false),
  })
  .strict();

export type CreateGradingPolicyDto = z.infer<typeof createGradingPolicySchema>;

export const updateGradingPolicySchema = z
  .object({
    name: safeUnicodeString(1, 100).optional(),
    description: safeUnicodeString(1, 255).optional().nullable(),
    passMarkPercentage: z.number().int().min(0).max(10000).optional(),
    componentPassRequired: z.boolean().optional(),
    failAnySubjectFailsAll: z.boolean().optional(),
    optionalSubjectRule: optionalSubjectRuleSchema.optional(),
    creditWeighted: z.boolean().optional(),
    roundingRule: z.enum(['HALF_UP', 'FLOOR', 'CEIL', 'NONE']).optional(),
    decimalPlaces: z.number().int().min(0).max(4).optional(),
    tieBreakerRules: z.array(tieBreakerRuleEnum).optional(),
    isDefault: z.boolean().optional(),
  })
  .strict();

export type UpdateGradingPolicyDto = z.infer<typeof updateGradingPolicySchema>;

// 4. Calculation Execution DTOs
export const componentScoreInputSchema = z
  .object({
    componentId: z.string(),
    name: safeUnicodeString(1, 100),
    maxMarks: z.number().int().min(1),
    obtainedMarks: z.number().int().min(0),
    passMarks: z.number().int().min(0).optional(),
    isAbsent: z.boolean().optional(),
    isWithheld: z.boolean().optional(),
    isExempt: z.boolean().optional(),
  })
  .strict();

export const subjectScoreInputSchema = z
  .object({
    subjectId: z.string(),
    name: safeUnicodeString(1, 100),
    code: safeCodeString(1, 50).optional(),
    isOptional: z.boolean().optional(),
    creditHours: z.number().min(0).max(30).optional(),
    components: z.array(componentScoreInputSchema).min(1),
  })
  .strict();

export const calculateStudentGpaDtoSchema = z
  .object({
    policyId: z.string().uuid(),
    studentId: z.string(),
    rollNumber: z.union([z.number().int(), safeUnicodeString(1, 50)]).optional(),
    subjects: z.array(subjectScoreInputSchema).min(1),
  })
  .strict();

export type CalculateStudentGpaDto = z.infer<typeof calculateStudentGpaDtoSchema>;

export const calculateSubjectRequestSchema = z
  .object({
    policyId: z.string().uuid(),
    subject: subjectScoreInputSchema,
  })
  .strict();
export type CalculateSubjectRequestDto = z.infer<typeof calculateSubjectRequestSchema>;

export const calculateOverallRequestSchema = calculateStudentGpaDtoSchema;
export type CalculateOverallRequestDto = CalculateStudentGpaDto;
