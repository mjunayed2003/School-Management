import { z } from 'zod';

export const QuestionTypeEnum = z.enum([
  'MCQ_SINGLE',
  'MCQ_MULTIPLE',
  'TRUE_FALSE',
]);

export const DifficultyEnum = z.enum(['EASY', 'MEDIUM', 'HARD']);

export const EResourceTypeEnum = z.enum([
  'PDF',
  'SLIDES',
  'VIDEO_LINK',
  'DOCUMENT',
]);

// 1. Homework
export const createHomeworkSchema = z.object({
  sessionId: z.string().uuid(),
  classId: z.string().uuid(),
  sectionId: z.string().uuid(),
  subjectId: z.string().uuid(),
  title: z.string().min(2).max(200),
  description: z.string().min(2),
  assignedDate: z.string().min(10),
  dueDate: z.string().datetime(),
  maxMarks: z.number().positive().optional().default(10),
  attachments: z
    .array(
      z.object({
        name: z.string(),
        url: z.string().url(),
        type: z.string().optional(),
      }),
    )
    .optional(),
});
export type CreateHomeworkDto = z.infer<typeof createHomeworkSchema>;

// 2. Submit Homework
export const submitHomeworkSchema = z.object({
  homeworkId: z.string().uuid(),
  content: z.string().optional(),
  attachments: z
    .array(
      z.object({
        name: z.string(),
        url: z.string().url(),
        type: z.string().optional(),
      }),
    )
    .optional(),
});
export type SubmitHomeworkDto = z.infer<typeof submitHomeworkSchema>;

// 3. Grade Homework
export const gradeHomeworkSubmissionSchema = z.object({
  marksObtained: z.number().min(0),
  feedback: z.string().max(500).optional(),
});
export type GradeHomeworkSubmissionDto = z.infer<
  typeof gradeHomeworkSubmissionSchema
>;

// 4. Question Bank
export const createQuestionSchema = z.object({
  classId: z.string().uuid(),
  subjectId: z.string().uuid(),
  chapter: z.string().max(100).optional(),
  type: QuestionTypeEnum.default('MCQ_SINGLE'),
  difficulty: DifficultyEnum.default('MEDIUM'),
  questionText: z.string().min(2),
  options: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
    }),
  ),
  correctAnswer: z.array(z.string()).min(1),
  explanation: z.string().optional(),
  marks: z.number().positive().default(1),
});
export type CreateQuestionDto = z.infer<typeof createQuestionSchema>;

// 5. Create Online Exam
export const createOnlineExamSchema = z.object({
  sessionId: z.string().uuid(),
  classId: z.string().uuid(),
  subjectId: z.string().uuid(),
  title: z.string().min(2).max(200),
  instructions: z.string().optional(),
  durationMinutes: z.number().int().min(5).max(300).default(30),
  totalMarks: z.number().positive(),
  passMarks: z.number().positive(),
  negativeMarkPerWrong: z.number().min(0).default(0),
  isShuffled: z.boolean().default(true),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
  questionIds: z.array(z.string().uuid()).min(1),
});
export type CreateOnlineExamDto = z.infer<typeof createOnlineExamSchema>;

// 6. Submit Online Exam Attempt
export const submitOnlineExamSchema = z.object({
  attemptId: z.string().uuid(),
  answers: z.record(z.string(), z.array(z.string())),
});
export type SubmitOnlineExamDto = z.infer<typeof submitOnlineExamSchema>;

// 7. E-Resource
export const createEResourceSchema = z.object({
  classId: z.string().uuid(),
  subjectId: z.string().uuid(),
  title: z.string().min(2).max(200),
  type: EResourceTypeEnum.default('PDF'),
  fileUrl: z.string().url().optional(),
  videoEmbedUrl: z.string().url().optional(),
  description: z.string().max(500).optional(),
});
export type CreateEResourceDto = z.infer<typeof createEResourceSchema>;

