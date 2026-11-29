import { z } from 'zod';
import { safeCodeString, safeUnicodeString } from '../../../core/validation/unicode-sanitizer.js';

export const FeeHeadTypeEnum = z.enum([
  'TUITION',
  'ADMISSION',
  'SESSION',
  'EXAM',
  'TRANSPORT',
  'HOSTEL',
  'LIBRARY',
  'ID_CARD',
  'LABORATORY',
  'CUSTOM',
]);

export const FeeFrequencyEnum = z.enum(['ONE_TIME', 'MONTHLY', 'TERM', 'YEARLY']);

export const DiscountTypeEnum = z.enum(['PERCENT', 'FIXED']);

export const DiscountCategoryEnum = z.enum([
  'SIBLING',
  'CATEGORY_WAIVER',
  'SCHOLARSHIP',
  'STAFF_CHILD',
  'MERIT',
  'CUSTOM',
]);

export const LateFineTypeEnum = z.enum(['FIXED', 'PER_DAY']);

export const CreateFeeHeadSchema = z
  .object({
    name: safeUnicodeString(1, 100),
    nameBn: safeUnicodeString(1, 100).optional().nullable(),
    nameEn: safeUnicodeString(1, 100).optional().nullable(),
    code: safeCodeString(1, 50),
    type: FeeHeadTypeEnum.default('CUSTOM'),
    frequency: FeeFrequencyEnum.default('MONTHLY'),
    isRefundable: z.boolean().default(false),
    description: safeUnicodeString(1, 255).optional().nullable(),
  })
  .strict();

export type CreateFeeHeadDto = z.infer<typeof CreateFeeHeadSchema>;

export const UpdateFeeHeadSchema = CreateFeeHeadSchema.partial().strict();
export type UpdateFeeHeadDto = z.infer<typeof UpdateFeeHeadSchema>;

export const CreateStudentCategorySchema = z
  .object({
    name: safeUnicodeString(1, 100),
    nameBn: safeUnicodeString(1, 100).optional().nullable(),
    code: safeCodeString(1, 50),
    description: safeUnicodeString(1, 255).optional().nullable(),
    isDefault: z.boolean().default(false),
  })
  .strict();

export type CreateStudentCategoryDto = z.infer<typeof CreateStudentCategorySchema>;

export const UpdateStudentCategorySchema = CreateStudentCategorySchema.partial().strict();
export type UpdateStudentCategoryDto = z.infer<typeof UpdateStudentCategorySchema>;

export const CreateFeePlanSchema = z
  .object({
    academicYearId: z.string().uuid(),
    name: safeUnicodeString(1, 100),
    code: safeCodeString(1, 50),
    isDefault: z.boolean().default(false),
    description: safeUnicodeString(1, 255).optional().nullable(),
  })
  .strict();

export type CreateFeePlanDto = z.infer<typeof CreateFeePlanSchema>;

export const UpdateFeePlanSchema = z
  .object({
    name: safeUnicodeString(1, 100).optional(),
    isDefault: z.boolean().optional(),
    description: safeUnicodeString(1, 255).optional().nullable(),
  })
  .strict();

export type UpdateFeePlanDto = z.infer<typeof UpdateFeePlanSchema>;

export const CreateFeePlanItemSchema = z
  .object({
    feeHeadId: z.string().uuid(),
    levelId: z.string().uuid().optional(),
    studentCategoryId: z.string().uuid().optional(),
    subjectGroupId: z.string().uuid().optional(),
    shiftId: z.string().uuid().optional(),
    amount: z.union([z.string(), z.number(), z.bigint()]).transform((val) => {
      const b = BigInt(val);
      if (b < 0n) throw new Error('Fee amount cannot be negative');
      return b;
    }),
  })
  .strict();

export type CreateFeePlanItemDto = z.infer<typeof CreateFeePlanItemSchema>;

export const UpdateFeePlanItemSchema = z
  .object({
    amount: z.union([z.string(), z.number(), z.bigint()]).transform((val) => {
      const b = BigInt(val);
      if (b < 0n) throw new Error('Fee amount cannot be negative');
      return b;
    }),
  })
  .strict();

export type UpdateFeePlanItemDto = z.infer<typeof UpdateFeePlanItemSchema>;

export const CreateInstallmentScheduleSchema = z
  .object({
    name: safeUnicodeString(1, 100),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be YYYY-MM-DD'),
    percentage: z.number().int().min(1).max(10000).default(10000),
    installmentOrder: z.number().int().min(1).default(1),
  })
  .strict();

export type CreateInstallmentScheduleDto = z.infer<typeof CreateInstallmentScheduleSchema>;

export const CreateDiscountRuleSchema = z
  .object({
    name: safeUnicodeString(1, 100),
    code: safeCodeString(1, 50),
    category: DiscountCategoryEnum.default('CUSTOM'),
    discountType: DiscountTypeEnum.default('PERCENT'),
    discountValue: z.union([z.string(), z.number(), z.bigint()]).transform((val) => {
      const b = BigInt(val);
      if (b < 0n) throw new Error('Discount value cannot be negative');
      return b;
    }),
    isStackable: z.boolean().default(false),
    priority: z.number().int().min(1).default(1),
    minSiblings: z.number().int().min(0).default(0),
    studentCategoryId: z.string().uuid().optional(),
    applicableFeeHeadIds: z.array(z.string().uuid()).default([]),
  })
  .strict();

export type CreateDiscountRuleDto = z.infer<typeof CreateDiscountRuleSchema>;

export const CreateLateFineRuleSchema = z
  .object({
    name: safeUnicodeString(1, 100),
    fineType: LateFineTypeEnum.default('FIXED'),
    amount: z.union([z.string(), z.number(), z.bigint()]).transform((val) => {
      const b = BigInt(val);
      if (b < 0n) throw new Error('Fine amount cannot be negative');
      return b;
    }),
    graceDays: z.number().int().min(0).default(0),
    maxFineCap: z
      .union([z.string(), z.number(), z.bigint()])
      .optional()
      .transform((val) => (val != null ? BigInt(val) : undefined)),
    applicableFeeHeadIds: z.array(z.string().uuid()).default([]),
  })
  .strict();

export type CreateLateFineRuleDto = z.infer<typeof CreateLateFineRuleSchema>;

export const FeeCalculationRequestSchema = z
  .object({
    feePlanId: z.string().uuid(),
    studentId: z.string().uuid().optional().default('00000000-0000-0000-0000-000000000000'),
    levelId: z.string().uuid(),
    studentCategoryId: z.string().uuid().optional(),
    subjectGroupId: z.string().uuid().optional(),
    shiftId: z.string().uuid().optional(),
    siblingCount: z.number().int().min(0).default(0),
    dueDate: z.string().optional(),
    paymentDate: z.string().optional(),
    roundingRule: z.enum(['HALF_UP', 'FLOOR', 'CEIL']).default('HALF_UP'),
  })
  .strict();

export type FeeCalculationRequestDto = z.infer<typeof FeeCalculationRequestSchema>;
