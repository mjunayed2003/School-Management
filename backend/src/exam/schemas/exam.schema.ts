import { z } from 'zod';

export const createExamTermSchema = z.object({
  sessionId: z.string().uuid(),
  name: z.string().min(2).max(100),
  startDate: z.string().min(10),
  endDate: z.string().min(10),
  weightage: z.number().min(1).max(100).default(100),
});
export type CreateExamTermDto = z.infer<typeof createExamTermSchema>;

export const createGradeScaleSchema = z.object({
  name: z.string().min(2).max(100).default('Standard 5.0 Scale'),
  bands: z.array(
    z.object({
      minMark: z.number().min(0).max(100),
      maxMark: z.number().min(0).max(100),
      gradePoint: z.number().min(0).max(5),
      letterGrade: z.string().min(1).max(5),
      remarks: z.string().max(50).optional(),
    }),
  ),
});
export type CreateGradeScaleDto = z.infer<typeof createGradeScaleSchema>;

export const createExamScheduleSchema = z.object({
  termId: z.string().uuid(),
  classId: z.string().uuid(),
  subjectId: z.string().uuid(),
  examDate: z.string().min(10),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Format must be HH:MM'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Format must be HH:MM'),
  roomNo: z.string().max(50).optional(),
  maxMarks: z.number().positive().default(100),
  passMarks: z.number().positive().default(33),
});
export type CreateExamScheduleDto = z.infer<typeof createExamScheduleSchema>;

export const setMarkDistributionSchema = z.object({
  termId: z.string().uuid(),
  classId: z.string().uuid(),
  subjectId: z.string().uuid(),
  cqMax: z.number().min(0).optional().default(70),
  cqPass: z.number().min(0).optional().default(23),
  mcqMax: z.number().min(0).optional().default(30),
  mcqPass: z.number().min(0).optional().default(10),
  practicalMax: z.number().min(0).optional().default(0),
  practicalPass: z.number().min(0).optional().default(0),
  caMax: z.number().min(0).optional().default(0),
  caPass: z.number().min(0).optional().default(0),
  isPassSeparate: z.boolean().default(true),
});
export type SetMarkDistributionDto = z.infer<typeof setMarkDistributionSchema>;

export const enterExamMarksSchema = z.object({
  termId: z.string().uuid(),
  classId: z.string().uuid(),
  sectionId: z.string().uuid(),
  subjectId: z.string().uuid(),
  marks: z.array(
    z.object({
      studentId: z.string().uuid(),
      cqMarks: z.number().min(0).optional().default(0),
      mcqMarks: z.number().min(0).optional().default(0),
      practicalMarks: z.number().min(0).optional().default(0),
      caMarks: z.number().min(0).optional().default(0),
      isAbsent: z.boolean().default(false),
    }),
  ),
});
export type EnterExamMarksDto = z.infer<typeof enterExamMarksSchema>;

export const processExamResultSchema = z.object({
  termId: z.string().uuid(),
  classId: z.string().uuid(),
});
export type ProcessExamResultDto = z.infer<typeof processExamResultSchema>;

export const generateSeatPlanSchema = z.object({
  termId: z.string().uuid(),
  classId: z.string().uuid(),
  rooms: z.array(
    z.object({
      roomNo: z.string().min(1),
      capacity: z.number().int().positive(),
    }),
  ),
});
export type GenerateSeatPlanDto = z.infer<typeof generateSeatPlanSchema>;
