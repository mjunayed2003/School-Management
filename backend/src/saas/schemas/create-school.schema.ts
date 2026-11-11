import { z } from 'zod';

export const createSchoolSchema = z.object({
  name: z.string().min(2, 'School name must be at least 2 characters').max(200),
  slug: z
    .string()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric and hyphens'),
  subdomain: z.string().optional(),
  address: z.string().min(5, 'Address is required'),
  phone: z.string().min(10, 'Valid phone number is required'),
  email: z.string().email('Invalid school email'),
  website: z.string().url().optional(),
  planId: z.string().uuid('Valid plan UUID is required'),
  trialDays: z.number().int().min(0).max(365).default(14),
  initialSmsCredits: z.number().int().min(0).default(50),
  adminFirstName: z.string().min(2, 'Admin first name is required'),
  adminLastName: z.string().min(2, 'Admin last name is required'),
  adminEmail: z.string().email('Invalid admin email'),
  adminPassword: z.string().min(8, 'Admin password must be at least 8 characters'),
});

export type CreateSchoolDto = z.infer<typeof createSchoolSchema>;

