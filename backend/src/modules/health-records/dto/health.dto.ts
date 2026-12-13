import { z } from 'zod';
import { HEALTH_UPDATE_STATUSES } from '@smart-campus/shared';

export const HEALTH_ACCESS_REASON_CODES = [
  'CARE',
  'COUNSELING',
  'AUDIT',
  'LEGAL',
  'EMERGENCY',
  'ADMINISTRATIVE',
] as const;

export const UpsertHealthRecordSchema = z
  .object({
    allergies: z.string().trim().max(1000).optional(),
    chronicConditions: z.string().trim().max(1000).optional(),
    medications: z.string().trim().max(1000).optional(),
    vaccinationRecords: z.string().trim().max(2000).optional(),
    disabilitiesSpecialNeeds: z.string().trim().max(1000).optional(),
    doctorInfo: z.string().trim().max(1000).optional(),
    bloodGroup: z.string().trim().max(10).optional(),
    emergencyContactName: z.string().trim().max(150).optional(),
    emergencyContactPhone: z.string().trim().max(50).optional(),
    emergencyContactRelation: z.string().trim().max(50).optional(),
  })
  .strict();

export type UpsertHealthRecordDto = z.infer<typeof UpsertHealthRecordSchema>;
export const upsertHealthRecordSchema = UpsertHealthRecordSchema;

export const RequestHealthUpdateSchema = z
  .object({
    proposedChanges: UpsertHealthRecordSchema,
    reason: z.string().trim().min(5).max(500).optional(),
  })
  .strict();

export type RequestHealthUpdateDto = z.infer<typeof RequestHealthUpdateSchema>;
export const requestHealthUpdateSchema = RequestHealthUpdateSchema;

export const ReviewHealthUpdateSchema = z
  .object({
    status: z.enum(['APPROVED', 'REJECTED']),
    reviewNotes: z.string().trim().max(500).optional(),
  })
  .strict();

export type ReviewHealthUpdateDto = z.infer<typeof ReviewHealthUpdateSchema>;
export const reviewHealthUpdateSchema = ReviewHealthUpdateSchema;

export const ListHealthRequestsQuerySchema = z
  .object({
    status: z.enum(HEALTH_UPDATE_STATUSES).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();

export type ListHealthRequestsQueryDto = z.infer<typeof ListHealthRequestsQuerySchema>;
export const listHealthRequestsQuerySchema = ListHealthRequestsQuerySchema;

export const GetHealthRecordQuerySchema = z
  .object({
    reasonCode: z.enum(HEALTH_ACCESS_REASON_CODES).default('CARE'),
  })
  .strict();

export type GetHealthRecordQueryDto = z.infer<typeof GetHealthRecordQuerySchema>;
export const getHealthRecordQuerySchema = GetHealthRecordQuerySchema;
