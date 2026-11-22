import { z } from 'zod';

export const generateLessonPlanRequestSchema = z
  .object({
    subjectId: z.string().uuid(),
    levelId: z.string().uuid(),
    topic: z.string().min(1).max(255),
    objectives: z.array(z.string().min(1).max(500)).min(1).max(10),
    durationMinutes: z.number().int().min(15).max(180).default(45),
    language: z.enum(['BANGLA', 'ENGLISH']).default('BANGLA'),
    syllabusExcerpt: z.string().max(5000).optional().nullable(),
  })
  .strict();

export const lessonPlanPhaseActivitySchema = z.object({
  phase: z.string().min(1).max(100),
  durationMinutes: z.number().int().positive().max(180),
  description: z.string().min(1).max(2000),
});

export const aiGeneratedLessonPlanSchema = z.object({
  title: z.string().min(1).max(255),
  topic: z.string().min(1).max(255),
  targetLevel: z.string().min(1).max(100),
  durationMinutes: z.number().int().min(15).max(180),
  learningObjectives: z.array(z.string().min(1)).min(1),
  starterActivity: z.string().min(1).max(2000),
  mainActivities: z.array(lessonPlanPhaseActivitySchema).min(1),
  plenary: z.string().min(1).max(2000),
  assessmentMethod: z.string().min(1).max(1000),
  requiredMaterials: z.array(z.string()).default([]),
});

export type GenerateLessonPlanRequestDto = z.infer<typeof generateLessonPlanRequestSchema>;
export type AiGeneratedLessonPlanDto = z.infer<typeof aiGeneratedLessonPlanSchema>;
