import { z } from 'zod';

export const createGuardianSchema = z
  .object({
    nameBn: z.string().max(150).optional().nullable(),
    nameEn: z.string().min(1, 'Guardian English name is required').max(150),
    relationshipType: z.enum([
      'FATHER',
      'MOTHER',
      'PATERNAL_UNCLE',
      'MATERNAL_UNCLE',
      'BROTHER',
      'SISTER',
      'LEGAL_GUARDIAN',
      'OTHER',
    ]),
    phone: z.string().min(5, 'Valid phone number is required').max(50),
    email: z.string().email('Invalid email address').max(255).optional().nullable(),
    occupation: z.string().max(150).optional().nullable(),
    nid: z.string().max(50).optional().nullable(),
    address: z.record(z.string(), z.unknown()).optional().nullable(),
    userId: z.string().uuid('Invalid user UUID').optional().nullable(),
  })
  .strict();

export type CreateGuardianDto = z.infer<typeof createGuardianSchema>;

export const updateGuardianSchema = z
  .object({
    nameBn: z.string().max(150).optional().nullable(),
    nameEn: z.string().min(1).max(150).optional(),
    relationshipType: z
      .enum([
        'FATHER',
        'MOTHER',
        'PATERNAL_UNCLE',
        'MATERNAL_UNCLE',
        'BROTHER',
        'SISTER',
        'LEGAL_GUARDIAN',
        'OTHER',
      ])
      .optional(),
    phone: z.string().min(5).max(50).optional(),
    email: z.string().email().max(255).optional().nullable(),
    occupation: z.string().max(150).optional().nullable(),
    nid: z.string().max(50).optional().nullable(),
    address: z.record(z.string(), z.unknown()).optional().nullable(),
    userId: z.string().uuid().optional().nullable(),
  })
  .strict();

export type UpdateGuardianDto = z.infer<typeof updateGuardianSchema>;

export const linkStudentSchema = z
  .object({
    studentId: z.string().uuid('Invalid student UUID'),
    relationship: z.string().min(1, 'Relationship is required').max(50),
    isPrimary: z.boolean().default(false),
    isEmergencyContact: z.boolean().default(false),
  })
  .strict();

export type LinkStudentDto = z.infer<typeof linkStudentSchema>;

export const guardianQuerySchema = z
  .object({
    search: z.string().max(100).optional(),
    phone: z.string().max(50).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export type GuardianQueryDto = z.infer<typeof guardianQuerySchema>;
