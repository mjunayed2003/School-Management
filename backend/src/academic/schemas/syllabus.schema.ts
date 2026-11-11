import { z } from 'zod';

export const createChapterSchema = z.object({
  classId: z.string().uuid('Valid Class ID is required'),
  subjectId: z.string().uuid('Valid Subject ID is required'),
  chapterNo: z.number().int().positive('Chapter number must be a positive integer'),
  title: z.string().min(2, 'Chapter title is required').max(200),
  description: z.string().optional(),
  totalEstimatedPeriods: z.number().int().positive().default(5),
});
export type CreateChapterDto = z.infer<typeof createChapterSchema>;

export const createLessonPlanSchema = z.object({
  chapterId: z.string().uuid('Valid Chapter ID is required'),
  teacherId: z.string().uuid('Valid Teacher ID is required'),
  topic: z.string().min(2, 'Lesson topic is required').max(250),
  plannedDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
  periodNo: z.number().int().positive().optional(),
  notes: z.string().optional(),
});
export type CreateLessonPlanDto = z.infer<typeof createLessonPlanSchema>;

export const completeLessonPlanSchema = z.object({
  actualCompletedDate: z
    .string()
    .datetime()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/))
    .optional(),
  teacherRemarks: z.string().optional(),
  status: z.enum(['COMPLETED', 'RESCHEDULED', 'IN_PROGRESS']).default('COMPLETED'),
});
export type CompleteLessonPlanDto = z.infer<typeof completeLessonPlanSchema>;

