import { z } from 'zod';

export const updateRecruitmentConfigSchema = z.object({
  retentionMonths: z.number().int().min(1).max(60).optional(),
  autoAnonymize: z.boolean().optional(),
  maxCvSizeBytes: z.number().int().min(1048576).max(20971520).optional(), // 1MB to 20MB
  allowedMimeTypes: z.array(z.string()).optional(),
});

export type UpdateRecruitmentConfigDto = z.infer<typeof updateRecruitmentConfigSchema>;

export const convertHireSchema = z.object({
  employeeId: z.string().min(1).max(50),
  employmentType: z.enum([
    'PERMANENT',
    'PROBATION',
    'CONTRACTUAL',
    'PART_TIME',
    'GUEST',
    'INTERN',
  ]).default('PROBATION'),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'joiningDate must be YYYY-MM-DD'),
  isTeacher: z.boolean().default(false),
  subjects: z.array(z.string()).optional(),
  qualification: z.string().optional(),
});

export type ConvertHireDto = z.infer<typeof convertHireSchema>;
