import { z } from 'zod';

export const createJobPostSchema = z.object({
  jobCode: z.string().min(1).max(50),
  title: z.string().min(1).max(200),
  titleBn: z.string().max(200).optional(),
  department: z.string().min(1).max(100),
  designation: z.string().min(1).max(100),
  employmentType: z.enum([
    'PERMANENT',
    'PROBATION',
    'CONTRACTUAL',
    'PART_TIME',
    'GUEST',
    'INTERN',
  ]).default('PERMANENT'),
  vacancyCount: z.number().int().min(1).default(1),
  jobDescription: z.string().min(10),
  requirements: z.string().min(10),
  minExperienceYears: z.number().int().min(0).default(0),
  salaryRange: z.string().max(100).optional(),
  applicationDeadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'applicationDeadline must be YYYY-MM-DD'),
  isPublic: z.boolean().default(true),
});

export type CreateJobPostDto = z.infer<typeof createJobPostSchema>;

export const updateJobPostSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  titleBn: z.string().max(200).optional(),
  department: z.string().min(1).max(100).optional(),
  designation: z.string().min(1).max(100).optional(),
  employmentType: z.enum([
    'PERMANENT',
    'PROBATION',
    'CONTRACTUAL',
    'PART_TIME',
    'GUEST',
    'INTERN',
  ]).optional(),
  vacancyCount: z.number().int().min(1).optional(),
  jobDescription: z.string().min(10).optional(),
  requirements: z.string().min(10).optional(),
  minExperienceYears: z.number().int().min(0).optional(),
  salaryRange: z.string().max(100).optional(),
  applicationDeadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED', 'CANCELLED']).optional(),
  isPublic: z.boolean().optional(),
});

export type UpdateJobPostDto = z.infer<typeof updateJobPostSchema>;

export const jobPostQuerySchema = z.object({
  department: z.string().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED', 'CANCELLED']).optional(),
  isPublic: z.coerce.boolean().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type JobPostQueryDto = z.infer<typeof jobPostQuerySchema>;
