import { z } from 'zod';

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20).optional(),
  search: z.string().trim().max(100).optional(),
  branchId: z.string().uuid().optional(),
});

export type PaginationQueryDto = z.infer<typeof paginationQuerySchema>;

export const createStudentResourceSchema = z.object({
  nameEn: z.string().trim().min(3).max(150),
  nameBn: z.string().trim().min(3).max(150),
  studentCode: z.string().trim().min(2).max(50),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD date required'),
  guardianPhone: z.string().regex(/^(\+?880|0)1[3-9]\d{8}$/, 'Valid Bangladeshi mobile required'),
  branchId: z.string().uuid().optional(),
});

export type CreateStudentResourceDto = z.infer<typeof createStudentResourceSchema>;

export const markAttendanceResourceSchema = z.object({
  studentId: z.string().uuid(),
  sectionId: z.string().uuid().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD date required'),
  status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']),
  remarks: z.string().trim().max(255).optional(),
});

export type MarkAttendanceResourceDto = z.infer<typeof markAttendanceResourceSchema>;
