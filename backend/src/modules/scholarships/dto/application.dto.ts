import { z } from 'zod';

export const submitScholarshipApplicationSchema = z.object({
  schemeId: z.string().uuid(),
  studentId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  gpa: z.number().min(0).max(5.0).optional(),
  familyAnnualIncomeMinorUnits: z.string().regex(/^\d+$/).optional(),
  specialCategory: z.enum(['MERIT', 'ORPHAN', 'HAFIZ', 'HARDSHIP', 'STAFF_CHILD', 'GENERAL']).optional(),
  reason: z.string().min(5).max(1000),
});

export type SubmitScholarshipApplicationDto = z.infer<typeof submitScholarshipApplicationSchema>;

export const reviewScholarshipApplicationSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED', 'UNDER_REVIEW']),
  approvedAmountMinorUnits: z.string().regex(/^\d+$/).optional(),
  reviewerNotes: z.string().max(500).optional(),
});

export type ReviewScholarshipApplicationDto = z.infer<typeof reviewScholarshipApplicationSchema>;

export const applicationQuerySchema = z.object({
  schemeId: z.string().uuid().optional(),
  studentId: z.string().uuid().optional(),
  status: z.enum(['APPLIED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'RENEWED']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ApplicationQueryDto = z.infer<typeof applicationQuerySchema>;
