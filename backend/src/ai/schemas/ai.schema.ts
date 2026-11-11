import { z } from 'zod';

export const DifficultyLevel = z.enum(['EASY', 'MEDIUM', 'HARD']);
export type DifficultyLevel = z.infer<typeof DifficultyLevel>;

export const QuestionTypeEnum = z.enum(['MCQ', 'CREATIVE_CQ', 'SHORT_ANSWER']);
export type QuestionTypeEnum = z.infer<typeof QuestionTypeEnum>;

export const LanguageEnum = z.enum(['BN', 'EN']);
export type LanguageEnum = z.infer<typeof LanguageEnum>;

export const ToneEnum = z.enum(['ENCOURAGING', 'CONSTRUCTIVE', 'FORMAL']);
export type ToneEnum = z.infer<typeof ToneEnum>;

export const GenerateQuestionsSchema = z.object({
  classId: z.string().uuid(),
  subjectId: z.string().uuid(),
  chapter: z.string().min(1).optional(),
  difficulty: DifficultyLevel.optional().default('MEDIUM'),
  questionType: QuestionTypeEnum.optional().default('MCQ'),
  count: z.number().int().min(1).max(50).optional().default(5),
  language: LanguageEnum.optional().default('BN'),
  saveToQuestionBank: z.boolean().optional().default(false),
});
export type GenerateQuestionsDto = z.infer<typeof GenerateQuestionsSchema>;

export const GenerateLessonPlanSchema = z.object({
  classId: z.string().uuid(),
  subjectId: z.string().uuid(),
  topic: z.string().min(2),
  durationMinutes: z.number().int().min(20).max(120).optional().default(45),
  learningObjectives: z.array(z.string()).optional(),
  language: LanguageEnum.optional().default('BN'),
});
export type GenerateLessonPlanDto = z.infer<typeof GenerateLessonPlanSchema>;

export const PredictAtRiskSchema = z.object({
  academicSessionId: z.string().uuid().optional(),
  classId: z.string().uuid().optional(),
  minAttendanceThreshold: z.number().min(10).max(95).optional().default(75),
  minMarksThreshold: z.number().min(10).max(80).optional().default(50),
});
export type PredictAtRiskDto = z.infer<typeof PredictAtRiskSchema>;

export const ResolveRiskAlertSchema = z.object({
  resolutionNotes: z.string().min(3),
});
export type ResolveRiskAlertDto = z.infer<typeof ResolveRiskAlertSchema>;

export const GenerateRemarksSchema = z.object({
  studentId: z.string().uuid(),
  termId: z.string().uuid().optional(),
  tone: ToneEnum.optional().default('ENCOURAGING'),
  language: LanguageEnum.optional().default('BN'),
});
export type GenerateRemarksDto = z.infer<typeof GenerateRemarksSchema>;

export const ParentBotQuerySchema = z.object({
  studentId: z.string().uuid().optional(),
  query: z.string().min(2),
});
export type ParentBotQueryDto = z.infer<typeof ParentBotQuerySchema>;

