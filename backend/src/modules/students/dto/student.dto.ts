import { z } from 'zod';

export const createStudentSchema = z
  .object({
    studentCode: z.string().max(50).optional(), // Auto-generated if omitted
    nameBn: z.string().min(1, 'Bangla name is required').max(150),
    nameEn: z.string().min(1, 'English name is required').max(150),
    nameAr: z.string().max(150).optional().nullable(),
    fatherName: z.string().max(150).optional().nullable(),
    motherName: z.string().max(150).optional().nullable(),
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'dateOfBirth must be in YYYY-MM-DD format'),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
    religion: z
      .enum(['ISLAM', 'HINDUISM', 'BUDDHISM', 'CHRISTIANITY', 'OTHER'])
      .optional()
      .nullable(),
    bloodGroup: z
      .enum([
        'A_POSITIVE',
        'A_NEGATIVE',
        'B_POSITIVE',
        'B_NEGATIVE',
        'AB_POSITIVE',
        'AB_NEGATIVE',
        'O_POSITIVE',
        'O_NEGATIVE',
      ])
      .optional()
      .nullable(),
    birthRegNo: z.string().min(5, 'Valid birth registration number is required').max(50),
    address: z.record(z.string(), z.unknown()).optional().nullable(),
    photoUrl: z.string().max(500).optional().nullable(),
    categoryId: z.string().uuid().optional().nullable(),
    previousInstitution: z.string().max(255).optional().nullable(),
    userId: z.string().uuid().optional().nullable(),
    // Initial enrollment information
    academicYearId: z.string().uuid('Invalid academic year UUID'),
    levelId: z.string().uuid('Invalid level UUID'),
    sectionId: z.string().uuid('Invalid section UUID'),
    rollNumber: z.string().min(1, 'Roll number is required').max(50),
    // Optional initial guardian information
    guardianId: z.string().uuid().optional(),
    guardianPhone: z.string().max(50).optional(), // Used for duplicate detection
    guardianEmail: z.string().trim().email('Invalid guardian email address').max(255).optional(),
    allowDuplicate: z.boolean().optional().default(false), // Override flag for duplicate warnings
  })
  .strict();

export type CreateStudentDto = z.input<typeof createStudentSchema>;

export const updateStudentSchema = z
  .object({
    nameBn: z.string().min(1).max(150).optional(),
    nameEn: z.string().min(1).max(150).optional(),
    nameAr: z.string().max(150).optional().nullable(),
    fatherName: z.string().max(150).optional().nullable(),
    motherName: z.string().max(150).optional().nullable(),
    guardianPhone: z.string().min(6).max(50).optional().nullable(),
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
    religion: z
      .enum(['ISLAM', 'HINDUISM', 'BUDDHISM', 'CHRISTIANITY', 'OTHER'])
      .optional()
      .nullable(),
    bloodGroup: z
      .enum([
        'A_POSITIVE',
        'A_NEGATIVE',
        'B_POSITIVE',
        'B_NEGATIVE',
        'AB_POSITIVE',
        'AB_NEGATIVE',
        'O_POSITIVE',
        'O_NEGATIVE',
      ])
      .optional()
      .nullable(),
    birthRegNo: z.string().min(5).max(50).optional(),
    address: z.record(z.string(), z.unknown()).optional().nullable(),
    photoUrl: z.string().max(500).optional().nullable(),
    categoryId: z.string().uuid().optional().nullable(),
    previousInstitution: z.string().max(255).optional().nullable(),
    userId: z.string().uuid().optional().nullable(),
    status: z.enum(['ACTIVE', 'TRANSFERRED', 'PASSED_OUT', 'DROPPED', 'SUSPENDED']).optional(),
    currentLevelId: z.string().uuid().optional().nullable(),
    currentSectionId: z.string().uuid().optional().nullable(),
    currentRollNumber: z.string().min(1).max(50).optional().nullable(),
  })
  .strict();

export type UpdateStudentDto = z.infer<typeof updateStudentSchema>;

export const enrollStudentSchema = z
  .object({
    academicYearId: z.string().uuid('Invalid academic year UUID'),
    levelId: z.string().uuid('Invalid level UUID'),
    sectionId: z.string().uuid('Invalid section UUID'),
    rollNumber: z.string().min(1, 'Roll number is required').max(50),
    sessionStart: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .nullable(),
    sessionEnd: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .nullable(),
    status: z
      .enum(['ACTIVE', 'PROMOTED', 'RETAINED', 'TRANSFERRED', 'DROPPED', 'COMPLETED'])
      .default('ACTIVE'),
  })
  .strict();

export type EnrollStudentDto = z.infer<typeof enrollStudentSchema>;

export const studentQuerySchema = z
  .object({
    status: z.enum(['ACTIVE', 'TRANSFERRED', 'PASSED_OUT', 'DROPPED', 'SUSPENDED']).optional(),
    levelId: z.string().uuid().optional(),
    sectionId: z.string().uuid().optional(),
    academicYearId: z.string().uuid().optional(),
    search: z.string().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export type StudentQueryDto = z.infer<typeof studentQuerySchema>;
