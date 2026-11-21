import { z } from 'zod';

export const submitJobApplicationSchema = z.object({
  jobPostId: z.string().uuid(),
  name: z.string().min(2).max(150),
  email: z.string().email().max(120),
  phone: z.string().regex(/^(\+8801|01)[3-9]\d{8}$/, 'Valid Bangladeshi mobile number required'),
  highestQualification: z.string().min(2).max(150),
  experienceYears: z.number().int().min(0).max(60).default(0),
  coverLetter: z.string().max(3000).optional(),
  cvFileName: z.string().min(1).max(255),
  cvContentBase64: z.string().min(1),
  // Anti-bot & honeypot fields
  hpWebsite: z.string().max(100).optional(),
  botToken: z.string().optional(),
});

export type SubmitJobApplicationDto = z.infer<typeof submitJobApplicationSchema>;

export const updateApplicantStageSchema = z.object({
  stage: z.enum([
    'APPLIED',
    'SCREENING',
    'SHORTLISTED',
    'INTERVIEW',
    'OFFER_PENDING',
    'OFFER_ACCEPTED',
    'HIRED',
    'REJECTED',
    'WITHDRAWN',
  ]),
  rating: z.number().int().min(1).max(5).optional(),
  rejectionReason: z.string().max(1000).optional(),
});

export type UpdateApplicantStageDto = z.infer<typeof updateApplicantStageSchema>;

export const addInterviewNoteSchema = z.object({
  roundName: z.string().min(1).max(100),
  score: z.number().int().min(0).max(100).optional(),
  notes: z.string().min(5).max(3000),
  recommendation: z.enum(['STRONG_HIRE', 'HIRE', 'MAYBE', 'DO_NOT_HIRE']).default('MAYBE'),
});

export type AddInterviewNoteDto = z.infer<typeof addInterviewNoteSchema>;

export const applicantQuerySchema = z.object({
  jobPostId: z.string().uuid().optional(),
  stage: z.enum([
    'APPLIED',
    'SCREENING',
    'SHORTLISTED',
    'INTERVIEW',
    'OFFER_PENDING',
    'OFFER_ACCEPTED',
    'HIRED',
    'REJECTED',
    'WITHDRAWN',
  ]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type ApplicantQueryDto = z.infer<typeof applicantQuerySchema>;
