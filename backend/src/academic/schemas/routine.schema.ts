import { z } from 'zod';

export const DAYS_OF_WEEK = [
  'SATURDAY',
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
] as const;

export const createRoutineSchema = z.object({
  sessionId: z.string().uuid('Valid Session ID is required'),
  classId: z.string().uuid('Valid Class ID is required'),
  sectionId: z.string().uuid('Valid Section ID is required'),
  subjectId: z.string().uuid('Valid Subject ID is required'),
  teacherId: z.string().uuid('Valid Teacher ID is required'),
  dayOfWeek: z.enum(DAYS_OF_WEEK),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format must be HH:MM (e.g. 09:00)'),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format must be HH:MM (e.g. 09:45)'),
  roomNo: z.string().max(50).optional(),
});
export type CreateRoutineDto = z.infer<typeof createRoutineSchema>;

export const checkRoutineConflictSchema = z.object({
  sessionId: z.string().uuid(),
  teacherId: z.string().uuid(),
  dayOfWeek: z.enum(DAYS_OF_WEEK),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  roomNo: z.string().optional(),
  excludeRoutineId: z.string().uuid().optional(),
});
export type CheckRoutineConflictDto = z.infer<typeof checkRoutineConflictSchema>;

