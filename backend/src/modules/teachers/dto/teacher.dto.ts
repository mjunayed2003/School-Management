import { z } from 'zod';

export const createTeacherSchema = z
  .object({
    nameBn: z.string().min(1, 'Bangla name is required').max(150),
    nameEn: z.string().min(1, 'English name is required').max(150),
    designation: z.string().min(1, 'Designation is required').max(100),
    subjects: z.array(z.string().min(1)).default([]),
    qualification: z.string().min(1, 'Qualification is required').max(255),
    joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'joiningDate must be YYYY-MM-DD'),
    phone: z.string().min(5, 'Valid phone number is required').max(50),
    email: z.string().email('Invalid email address').max(255).optional().nullable(),
    userId: z.string().uuid('Invalid user UUID').optional().nullable(),
  })
  .strict();

export type CreateTeacherDto = z.infer<typeof createTeacherSchema>;

export const updateTeacherSchema = z
  .object({
    nameBn: z.string().min(1).max(150).optional(),
    nameEn: z.string().min(1).max(150).optional(),
    designation: z.string().min(1).max(100).optional(),
    subjects: z.array(z.string().min(1)).optional(),
    qualification: z.string().min(1).max(255).optional(),
    joiningDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'joiningDate must be YYYY-MM-DD')
      .optional(),
    phone: z.string().min(5).max(50).optional(),
    email: z.string().email('Invalid email address').max(255).optional().nullable(),
    userId: z.string().uuid().optional().nullable(),
    status: z.enum(['ACTIVE', 'INACTIVE', 'ON_LEAVE', 'RESIGNED', 'TERMINATED']).optional(),
  })
  .strict();

export type UpdateTeacherDto = z.infer<typeof updateTeacherSchema>;

export const teacherQuerySchema = z
  .object({
    status: z.enum(['ACTIVE', 'INACTIVE', 'ON_LEAVE', 'RESIGNED', 'TERMINATED']).optional(),
    search: z.string().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export type TeacherQueryDto = z.infer<typeof teacherQuerySchema>;
