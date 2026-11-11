import { z } from 'zod';

export const createSubjectSchema = z.object({
  name: z.string().min(2, 'Subject name is required (e.g. Bangla, English, Physics)').max(150),
  code: z.string().min(1, 'Subject code is required (e.g. 101, 107)').max(50),
  type: z.enum(['THEORY', 'PRACTICAL', 'BOTH']).default('THEORY'),
  hasPractical: z.boolean().default(false),
  totalMarks: z.number().int().positive().default(100),
  passMarks: z.number().int().positive().default(33),
});
export type CreateSubjectDto = z.infer<typeof createSubjectSchema>;

export const assignClassSubjectSchema = z.object({
  classId: z.string().uuid('Valid Class ID is required'),
  subjectId: z.string().uuid('Valid Subject ID is required'),
  groupId: z.string().uuid().optional(),
  isCompulsory: z.boolean().default(true),
  isOptionalCandidate: z.boolean().default(false),
});
export type AssignClassSubjectDto = z.infer<typeof assignClassSubjectSchema>;

export const assignStudentOptionalSubjectSchema = z.object({
  studentId: z.string().uuid('Valid Student ID is required'),
  subjectId: z.string().uuid('Valid Subject ID is required'),
  sessionId: z.string().uuid('Valid Academic Session ID is required'),
});
export type AssignStudentOptionalSubjectDto = z.infer<typeof assignStudentOptionalSubjectSchema>;

