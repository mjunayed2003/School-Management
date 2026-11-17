import { z } from 'zod';

export const CreateExamSchema = z
  .object({
    name: z.string().min(1).max(150),
    examType: z.enum(['CLASS_TEST', 'TERM', 'FINAL', 'BOARD_STYLE']).default('TERM'),
    academicYearId: z.string().uuid(),
    termId: z.string().uuid().optional().nullable(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'startDate must be YYYY-MM-DD'),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'endDate must be YYYY-MM-DD'),
    gradingPolicyId: z.string().uuid(),
    description: z.string().max(255).optional().nullable(),
  })
  .strict();

export type CreateExamDto = z.input<typeof CreateExamSchema>;

export const ComponentDistributionItemSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    maxMarks: z.number().int().min(1).max(100000), // hundredths
    passMarks: z.number().int().min(0).max(100000), // hundredths
  })
  .strict();

export const CreateExamScheduleSchema = z
  .object({
    examId: z.string().uuid(),
    levelId: z.string().uuid(),
    sectionId: z.string().uuid().optional().nullable(),
    subjectId: z.string().uuid(),
    examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'examDate must be YYYY-MM-DD'),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, 'startTime must be HH:MM'),
    endTime: z.string().regex(/^\d{2}:\d{2}$/, 'endTime must be HH:MM'),
    roomNumber: z.string().max(50).optional().nullable(),
    maxMarks: z.number().int().min(1).max(100000).default(10000),
    passMarks: z.number().int().min(0).max(100000).default(3300),
    marksDistribution: z.array(ComponentDistributionItemSchema).default([]),
  })
  .strict();

export type CreateExamScheduleDto = z.input<typeof CreateExamScheduleSchema>;

export const ExamComponentMarkSchema = z
  .object({
    componentId: z.string().min(1),
    name: z.string().min(1),
    maxMarks: z.number().int().min(0).max(100000),
    obtainedMarks: z.number().int().min(0).max(100000),
    passMarks: z.number().int().min(0).max(100000).optional(),
    isAbsent: z.boolean().optional().default(false),
    isWithheld: z.boolean().optional().default(false),
  })
  .strict();

export const StudentMarksInputSchema = z
  .object({
    studentId: z.string().uuid(),
    componentMarks: z.array(ExamComponentMarkSchema),
    isAbsent: z.boolean().optional().default(false),
    isWithheld: z.boolean().optional().default(false),
  })
  .strict();

export const BulkMarksEntrySchema = z
  .object({
    examScheduleId: z.string().uuid(),
    marks: z.array(StudentMarksInputSchema).min(1, 'At least one student mark is required'),
    saveAsDraft: z.boolean().optional(),
  })
  .strict();

export type BulkMarksEntryInput = z.infer<typeof BulkMarksEntrySchema>;

export const ReviewMarksSubmissionSchema = z
  .object({
    submissionId: z.string().uuid(),
    status: z.enum(['REVIEWED', 'LOCKED']),
    reviewNotes: z.string().max(500).optional().nullable(),
  })
  .strict();

export type ReviewMarksSubmissionDto = z.infer<typeof ReviewMarksSubmissionSchema>;

export const PublishResultsSchema = z
  .object({
    examId: z.string().uuid(),
    levelId: z.string().uuid().optional(),
    sectionId: z.string().uuid().optional(),
  })
  .strict();

export type PublishResultsDto = z.infer<typeof PublishResultsSchema>;

export const SubjectAmendmentDataSchema = z
  .object({
    subjectId: z.string().uuid(),
    componentMarks: z.array(ExamComponentMarkSchema),
  })
  .strict();

export const RequestAmendmentSchema = z
  .object({
    examResultId: z.string().uuid(),
    reason: z
      .string()
      .min(5, 'Amendment reason must be at least 5 characters')
      .max(1000, 'Reason too long'),
    updatedMarks: z
      .array(SubjectAmendmentDataSchema)
      .min(1, 'At least one subject mark update is required'),
  })
  .strict();

export type RequestAmendmentDto = z.infer<typeof RequestAmendmentSchema>;

export const ApproveAmendmentSchema = z
  .object({
    amendmentId: z.string().uuid(),
    action: z.enum(['APPROVE', 'REJECT']),
    reviewNote: z.string().max(500).optional().nullable(),
  })
  .strict();

export type ApproveAmendmentDto = z.infer<typeof ApproveAmendmentSchema>;

export const VerifyResultQuerySchema = z
  .object({
    code: z.string().min(10, 'Verification code invalid'),
    sig: z.string().min(10, 'Signature invalid'),
    tenantId: z.string().uuid().optional(),
  })
  .strict();

export type VerifyResultQueryDto = z.infer<typeof VerifyResultQuerySchema>;
