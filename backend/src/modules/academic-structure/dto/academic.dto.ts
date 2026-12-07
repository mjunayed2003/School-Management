import { z } from 'zod';
import {
  safeCodeString,
  safeUnicodeString,
  safeUuidSchema,
} from '../../../core/validation/unicode-sanitizer.js';

// 1. Academic Year DTOs
export const createAcademicYearSchema = z
  .object({
    name: safeUnicodeString(1, 100),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD date format'),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD date format'),
    status: z.enum(['PLANNED', 'ACTIVE', 'CLOSED']).default('PLANNED'),
  })
  .strict();

export type CreateAcademicYearDto = z.infer<typeof createAcademicYearSchema>;

export const updateAcademicYearSchema = z
  .object({
    name: safeUnicodeString(1, 100).optional(),
    startDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    endDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    status: z.enum(['PLANNED', 'ACTIVE', 'CLOSED']).optional(),
    reason: safeUnicodeString(1, 255).optional(),
  })
  .strict();

export type UpdateAcademicYearDto = z.infer<typeof updateAcademicYearSchema>;

// 2. Term DTOs
export const createTermSchema = z
  .object({
    academicYearId: z.string().uuid(),
    name: safeUnicodeString(1, 100),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .strict();

export type CreateTermDto = z.infer<typeof createTermSchema>;

export const updateTermSchema = z
  .object({
    name: safeUnicodeString(1, 100).optional(),
    startDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    endDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
  })
  .strict();

export type UpdateTermDto = z.infer<typeof updateTermSchema>;

// 3. Level DTOs
export const createLevelSchema = z
  .object({
    name: safeUnicodeString(1, 100),
    nameBn: safeUnicodeString(1, 100).optional().nullable(),
    code: safeCodeString(1, 50),
    orderIndex: z.number().int().min(0).default(0),
  })
  .strict();

export type CreateLevelDto = z.infer<typeof createLevelSchema>;

export const updateLevelSchema = z
  .object({
    name: safeUnicodeString(1, 100).optional(),
    nameBn: safeUnicodeString(1, 100).optional().nullable(),
    code: safeCodeString(1, 50).optional(),
    orderIndex: z.number().int().min(0).optional(),
  })
  .strict();

export type UpdateLevelDto = z.infer<typeof updateLevelSchema>;

// 4. Shift DTOs
export const createShiftSchema = z
  .object({
    name: safeUnicodeString(1, 100),
    startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Must be HH:mm (24-hour)'),
    endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Must be HH:mm (24-hour)'),
  })
  .strict();

export type CreateShiftDto = z.infer<typeof createShiftSchema>;

export const updateShiftSchema = z
  .object({
    name: safeUnicodeString(1, 100).optional(),
    startTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .optional(),
    endTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .optional(),
  })
  .strict();

export type UpdateShiftDto = z.infer<typeof updateShiftSchema>;

// 5. Department DTOs
export const createDepartmentSchema = z
  .object({
    name: safeUnicodeString(1, 100),
    nameBn: safeUnicodeString(1, 100).optional().nullable(),
    code: safeCodeString(1, 50),
  })
  .strict();

export type CreateDepartmentDto = z.infer<typeof createDepartmentSchema>;

export const updateDepartmentSchema = z
  .object({
    name: safeUnicodeString(1, 100).optional(),
    nameBn: safeUnicodeString(1, 100).optional().nullable(),
    code: safeCodeString(1, 50).optional(),
  })
  .strict();

export type UpdateDepartmentDto = z.infer<typeof updateDepartmentSchema>;

// 6. Subject Group DTOs
export const createSubjectGroupSchema = z
  .object({
    name: safeUnicodeString(1, 100),
    nameBn: safeUnicodeString(1, 100).optional().nullable(),
    code: safeCodeString(1, 50),
  })
  .strict();

export type CreateSubjectGroupDto = z.infer<typeof createSubjectGroupSchema>;

export const updateSubjectGroupSchema = z
  .object({
    name: safeUnicodeString(1, 100).optional(),
    nameBn: safeUnicodeString(1, 100).optional().nullable(),
    code: safeCodeString(1, 50).optional(),
  })
  .strict();

export type UpdateSubjectGroupDto = z.infer<typeof updateSubjectGroupSchema>;

// 7. Subject DTOs
export const createSubjectSchema = z
  .object({
    name: safeUnicodeString(1, 100),
    nameBn: safeUnicodeString(1, 100).optional().nullable(),
    nameEn: safeUnicodeString(1, 100).optional().nullable(),
    nameAr: safeUnicodeString(1, 100).optional().nullable(),
    code: safeCodeString(1, 50),
    type: z.enum(['THEORY', 'PRACTICAL', 'BOTH']).default('THEORY'),
    creditHours: z.number().min(0).max(30).optional().nullable(),
    passRule: safeUnicodeString(1, 100).optional().nullable(),
    isOptional: z.boolean().default(false),
    levelIds: z.array(safeUuidSchema).max(50).optional(),
  })
  .strict();

export type CreateSubjectDto = z.infer<typeof createSubjectSchema>;

export const updateSubjectSchema = z
  .object({
    name: safeUnicodeString(1, 100).optional(),
    nameBn: safeUnicodeString(1, 100).optional().nullable(),
    nameEn: safeUnicodeString(1, 100).optional().nullable(),
    nameAr: safeUnicodeString(1, 100).optional().nullable(),
    code: safeCodeString(1, 50).optional(),
    type: z.enum(['THEORY', 'PRACTICAL', 'BOTH']).optional(),
    creditHours: z.number().min(0).max(30).optional().nullable(),
    passRule: safeUnicodeString(1, 100).optional().nullable(),
    isOptional: z.boolean().optional(),
    levelIds: z.array(safeUuidSchema).max(50).optional(),
  })
  .strict();

export type UpdateSubjectDto = z.infer<typeof updateSubjectSchema>;

// 8. Section DTOs
export const sectionAttendanceModeSchema = z.enum(['DAILY', 'SUBJECT_WISE']);

export const createSectionSchema = z
  .object({
    academicYearId: safeUuidSchema,
    levelId: safeUuidSchema,
    shiftId: safeUuidSchema,
    name: safeUnicodeString(1, 50),
    capacity: z.number().int().min(1).max(500).default(40),
    classTeacherId: safeUuidSchema.optional().nullable(),
    attendanceMode: sectionAttendanceModeSchema.default('DAILY').optional(),
  })
  .strict();

export type CreateSectionDto = z.infer<typeof createSectionSchema>;

export const updateSectionSchema = z
  .object({
    name: safeUnicodeString(1, 50).optional(),
    capacity: z.number().int().min(1).max(500).optional(),
    classTeacherId: safeUuidSchema.optional().nullable(),
    shiftId: safeUuidSchema.optional(),
    attendanceMode: sectionAttendanceModeSchema.optional(),
  })
  .strict();

export type UpdateSectionDto = z.infer<typeof updateSectionSchema>;

// 9. Level Subject DTOs
export const createLevelSubjectSchema = z
  .object({
    levelId: z.string().uuid(),
    subjectId: z.string().uuid(),
    subjectGroupId: z.string().uuid().optional().nullable(),
    marksDistribution: z.record(z.string(), z.unknown()).default({}),
  })
  .strict();

export type CreateLevelSubjectDto = z.infer<typeof createLevelSubjectSchema>;

export const updateLevelSubjectSchema = z
  .object({
    subjectGroupId: z.string().uuid().optional().nullable(),
    marksDistribution: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export type UpdateLevelSubjectDto = z.infer<typeof updateLevelSubjectSchema>;

// 10. Section Subject Teacher DTOs
export const assignSectionTeacherSchema = z
  .object({
    sectionId: z.string().uuid(),
    subjectId: z.string().uuid(),
    teacherId: z.string().uuid(),
  })
  .strict();

export type AssignSectionTeacherDto = z.infer<typeof assignSectionTeacherSchema>;

// 11. Institution Template Apply DTO
export const applyTemplateSchema = z
  .object({
    institutionType: z.enum(['KG', 'SCHOOL', 'MADRASA', 'COLLEGE', 'POLYTECHNIC']),
    updateTenantType: z.boolean().optional(),
  })
  .strict();

export type ApplyTemplateDto = z.infer<typeof applyTemplateSchema>;

// 12. Plan Upgrade Request DTOs
export const createPlanUpgradeRequestSchema = z
  .object({
    requestedType: z.enum(['KG', 'SCHOOL', 'MADRASA', 'COLLEGE', 'POLYTECHNIC']),
    requestedPlan: z.enum(['BASIC', 'STANDARD', 'PREMIUM']).default('STANDARD'),
    reason: safeUnicodeString(2, 500).optional().nullable(),
  })
  .strict();

export type CreatePlanUpgradeRequestDto = z.infer<typeof createPlanUpgradeRequestSchema>;
