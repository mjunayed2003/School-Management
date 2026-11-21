import { z } from 'zod';

export const createOfferLetterSchema = z.object({
  applicantId: z.string().uuid(),
  designation: z.string().min(1).max(100),
  department: z.string().min(1).max(100),
  employmentType: z.enum([
    'PERMANENT',
    'PROBATION',
    'CONTRACTUAL',
    'PART_TIME',
    'GUEST',
    'INTERN',
  ]).default('PERMANENT'),
  offeredGrossSalaryMinorUnits: z.string().regex(/^\d+$/, 'Gross salary in integer minor units'),
  offeredJoiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'offeredJoiningDate must be YYYY-MM-DD'),
  acceptanceDeadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'acceptanceDeadline must be YYYY-MM-DD'),
  terms: z.string().max(4000).optional(),
});

export type CreateOfferLetterDto = z.infer<typeof createOfferLetterSchema>;

export const respondOfferLetterSchema = z.object({
  action: z.enum(['ACCEPT', 'REJECT']),
  rejectionReason: z.string().max(1000).optional(),
});

export type RespondOfferLetterDto = z.infer<typeof respondOfferLetterSchema>;
