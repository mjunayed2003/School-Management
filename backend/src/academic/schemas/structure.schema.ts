import { z } from 'zod';

// 1. Shift
export const createShiftSchema = z.object({
  name: z.string().min(2, 'Shift name is required (e.g. Morning, Day)').max(100),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format must be HH:MM (e.g. 07:30)'),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format must be HH:MM (e.g. 12:30)'),
});
export type CreateShiftDto = z.infer<typeof createShiftSchema>;

// 2. Class
export const createClassSchema = z.object({
  name: z.string().min(1, 'Class name is required (e.g. Class 6, Play)').max(100),
  numericValue: z.number().int().min(0).max(20).optional(),
  code: z.string().max(20).optional(),
});
export type CreateClassDto = z.infer<typeof createClassSchema>;

// 3. Section
export const createSectionSchema = z.object({
  classId: z.string().uuid('Valid Class ID is required'),
  shiftId: z.string().uuid().optional(),
  name: z.string().min(1, 'Section name is required (e.g. A, Padma, Green)').max(100),
  roomNo: z.string().max(50).optional(),
  capacity: z.number().int().positive().optional(),
  classTeacherId: z.string().uuid().optional(),
});
export type CreateSectionDto = z.infer<typeof createSectionSchema>;

export const updateSectionSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  shiftId: z.string().uuid().optional().nullable(),
  roomNo: z.string().max(50).optional().nullable(),
  capacity: z.number().int().positive().optional().nullable(),
  classTeacherId: z.string().uuid().optional().nullable(),
  isActive: z.boolean().optional(),
});
export type UpdateSectionDto = z.infer<typeof updateSectionSchema>;

// 4. Group / Stream
export const createGroupSchema = z.object({
  name: z.string().min(2, 'Group name is required (e.g. Science, Humanities, Business Studies)').max(100),
  code: z.string().max(20).optional(),
});
export type CreateGroupDto = z.infer<typeof createGroupSchema>;

