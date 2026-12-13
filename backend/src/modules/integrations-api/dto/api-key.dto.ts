import { z } from 'zod';
import {
  ALL_API_KEY_SCOPES,
  DEFAULT_API_KEY_RATE_LIMIT_RPM,
  MAX_API_KEY_RATE_LIMIT_RPM,
} from '../integrations-api.constants.js';

export const createApiKeySchema = z
  .object({
    name: z.string().trim().min(3).max(100),
    scopes: z.array(z.enum(ALL_API_KEY_SCOPES as [string, ...string[]])).min(1),
    branchId: z.string().uuid().optional(),
    ipAllowlist: z
      .array(
        z
          .string()
          .trim()
          .regex(
            /^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}(\/\d{1,2})?|[a-fA-F0-9:]+(\/\d{1,3})?)$/,
            'Invalid IP address or CIDR notation',
          ),
      )
      .default([])
      .optional(),
    isSandbox: z.boolean().default(false).optional(),
    rateLimitRpm: z
      .number()
      .int()
      .min(10)
      .max(MAX_API_KEY_RATE_LIMIT_RPM)
      .default(DEFAULT_API_KEY_RATE_LIMIT_RPM)
      .optional(),
    monthlyQuota: z.number().int().positive().optional(),
    expiresInDays: z.number().int().min(1).max(365).optional(),
  })
  .strict();

export type CreateApiKeyDto = z.infer<typeof createApiKeySchema>;

export const updateApiKeySchema = z
  .object({
    name: z.string().trim().min(3).max(100).optional(),
    scopes: z
      .array(z.enum(ALL_API_KEY_SCOPES as [string, ...string[]]))
      .min(1)
      .optional(),
    ipAllowlist: z
      .array(
        z
          .string()
          .trim()
          .regex(
            /^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}(\/\d{1,2})?|[a-fA-F0-9:]+(\/\d{1,3})?)$/,
            'Invalid IP address or CIDR notation',
          ),
      )
      .optional(),
    rateLimitRpm: z.number().int().min(10).max(MAX_API_KEY_RATE_LIMIT_RPM).optional(),
    monthlyQuota: z.number().int().positive().nullable().optional(),
  })
  .strict();

export type UpdateApiKeyDto = z.infer<typeof updateApiKeySchema>;

export const revokeApiKeySchema = z
  .object({
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

export type RevokeApiKeyDto = z.infer<typeof revokeApiKeySchema>;

export const rotateApiKeySchema = z
  .object({
    expiresInDays: z.number().int().min(1).max(365).optional(),
  })
  .strict();

export type RotateApiKeyDto = z.infer<typeof rotateApiKeySchema>;
