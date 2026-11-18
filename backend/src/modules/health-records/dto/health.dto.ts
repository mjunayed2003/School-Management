import { z } from 'zod';
import { HEALTH_UPDATE_STATUSES } from '@smart-campus/shared';

export const UpsertHealthRecordSchema = z.object({
  allergies: z.string().max(1000).optional(),
  chronicConditions: z.string().max(1000).optional(),
  medications: z.string().max(1000).optional(),
  vaccinationRecords: z.string().max(2000).optional(),
  disabilitiesSpecialNeeds: z.string().max(1000).optional(),
  doctorInfo: z.string().max(1000).optional(),
  bloodGroup: z.string().max(10).optional(),
  emergencyContactName: z.string().max(150).optional(),
  emergencyContactPhone: z.string().max(50).optional(),
  emergencyContactRelation: z.string().max(50).optional(),
});

export type UpsertHealthRecordDto = z.infer<typeof UpsertHealthRecordSchema>;
export const upsertHealthRecordSchema = UpsertHealthRecordSchema;

export const RequestHealthUpdateSchema = z.object({
  proposedChanges: z.record(z.string(), z.unknown()),
  reason: z.string().min(5).max(500).optional(),
});

export type RequestHealthUpdateDto = z.infer<typeof RequestHealthUpdateSchema>;
export const requestHealthUpdateSchema = RequestHealthUpdateSchema;

export const ReviewHealthUpdateSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  reviewNotes: z.string().max(500).optional(),
});

export type ReviewHealthUpdateDto = z.infer<typeof ReviewHealthUpdateSchema>;
export const reviewHealthUpdateSchema = ReviewHealthUpdateSchema;
