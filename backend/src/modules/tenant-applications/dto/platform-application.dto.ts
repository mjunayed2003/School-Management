import { z } from 'zod';
import { VALID_INSTITUTION_TYPES } from '../tenant-applications.constants.js';

export const listApplicationsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(['PENDING', 'CONTACTED', 'APPROVED', 'REJECTED', 'SPAM']).optional(),
    institutionType: z.enum(VALID_INSTITUTION_TYPES).optional(),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
    search: z.string().trim().max(100).optional(),
  })
  .strict();

export type ListApplicationsQueryDto = z.infer<typeof listApplicationsQuerySchema>;

export const updateApplicationStatusSchema = z
  .object({
    status: z.enum(['PENDING', 'CONTACTED', 'APPROVED', 'REJECTED', 'SPAM']),
    rejectionReason: z.string().trim().max(500).optional(),
    subdomain: z
      .string()
      .trim()
      .toLowerCase()
      .min(3)
      .max(50)
      .regex(/^[a-z0-9-]+$/, 'Subdomain may only contain lowercase letters, numbers, and hyphens')
      .optional(),
    note: z.string().trim().max(1000).optional(),
  })
  .strict()
  .refine(
    (data) => {
      if (data.status === 'REJECTED') {
        return !!data.rejectionReason && data.rejectionReason.length >= 3;
      }
      return true;
    },
    {
      message: 'Rejection reason is required (at least 3 characters) when rejecting an application',
      path: ['rejectionReason'],
    },
  );

export type UpdateApplicationStatusDto = z.infer<typeof updateApplicationStatusSchema>;

export const addApplicationNoteSchema = z
  .object({
    content: z.string().trim().min(1, 'Note content cannot be empty').max(2000),
  })
  .strict();

export type AddApplicationNoteDto = z.infer<typeof addApplicationNoteSchema>;

export const bulkMarkSpamSchema = z
  .object({
    applicationIds: z
      .array(z.string().uuid())
      .min(1, 'At least one application ID is required')
      .max(50),
    reason: z.string().trim().max(255).optional(),
  })
  .strict();

export type BulkMarkSpamDto = z.infer<typeof bulkMarkSpamSchema>;

export const addToBlocklistSchema = z
  .object({
    type: z.enum(['EMAIL_HASH', 'PHONE_HASH', 'IP_HASH']),
    value: z.string().trim().min(1, 'Blocklist value is required').max(255),
    reason: z.string().trim().min(3, 'Reason is required').max(255),
  })
  .strict();

export type AddToBlocklistDto = z.infer<typeof addToBlocklistSchema>;
