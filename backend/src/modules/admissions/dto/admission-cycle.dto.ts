import { z } from 'zod';

export const createAdmissionCycleSchema = z
  .object({
    academicYearId: z.string().uuid('Invalid academic year UUID'),
    levelId: z.string().uuid('Invalid level UUID'),
    name: z.string().min(1, 'Name is required').max(150),
    nameBn: z.string().max(150).optional().nullable(),
    openDate: z.string().datetime({ message: 'openDate must be an ISO 8601 string' }),
    closeDate: z.string().datetime({ message: 'closeDate must be an ISO 8601 string' }),
    seatCount: z.number().int().positive('Seat count must be positive'),
    applicationFee: z.number().int().min(0, 'Application fee cannot be negative').default(0),
    feePlanId: z.string().uuid().optional().nullable(),
    requiredDocuments: z
      .array(
        z.enum([
          'BIRTH_CERTIFICATE',
          'PREVIOUS_TRANSCRIPT',
          'PHOTO',
          'GUARDIAN_NID',
          'QUOTA_CERTIFICATE',
          'OTHER',
        ]),
      )
      .default([]),
    eligibilityRules: z
      .object({
        minAgeMonths: z.number().int().nonnegative().optional(),
        maxAgeMonths: z.number().int().nonnegative().optional(),
        minPreviousGpa: z.number().min(0).max(5).optional(),
      })
      .default({}),
    status: z.enum(['DRAFT', 'OPEN', 'CLOSED', 'ARCHIVED']).default('DRAFT'),
  })
  .strict();

export type CreateAdmissionCycleDto = z.input<typeof createAdmissionCycleSchema>;

export const updateAdmissionCycleSchema = createAdmissionCycleSchema.partial();
export type UpdateAdmissionCycleDto = z.input<typeof updateAdmissionCycleSchema>;
