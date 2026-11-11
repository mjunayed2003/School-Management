import { z } from 'zod';

export const registerSchoolSchema = z.object({
  schoolName: z
    .string()
    .min(2, 'School name must be at least 2 characters')
    .max(200),
  schoolSlug: z
    .string()
    .min(2)
    .max(50)
    .regex(
      /^[a-z0-9-]+$/,
      'Slug must be lowercase letters, numbers, and hyphens only',
    ),
  address: z.string().min(5, 'Address is required'),
  phone: z.string().min(10, 'Valid phone number is required'),
  email: z.string().email('Invalid school email'),
  adminFirstName: z.string().min(2, 'Admin first name is required'),
  adminLastName: z.string().min(2, 'Admin last name is required'),
  adminEmail: z.string().email('Invalid admin email'),
  adminPassword: z
    .string()
    .min(8, 'Admin password must be at least 8 characters'),
  planId: z.string().uuid().optional(),
});

export type RegisterSchoolDto = z.infer<typeof registerSchoolSchema>;

