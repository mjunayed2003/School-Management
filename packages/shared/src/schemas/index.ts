import { z } from 'zod';
import {
  DEFAULT_PAGE_SIZE,
  INSTITUTION_TYPES,
  MAX_PAGE_SIZE,
  PLAN_TIERS,
  USER_ROLES,
} from '../constants/index.js';

export const uuidSchema = z.string().uuid();

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export const institutionTypeSchema = z.enum(INSTITUTION_TYPES);
export const planTierSchema = z.enum(PLAN_TIERS);
export const userRoleSchema = z.enum(USER_ROLES);

export const poishaAmountSchema = z.bigint().nonnegative();

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
