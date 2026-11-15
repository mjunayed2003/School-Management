import { z } from 'zod';
import {
  DEFAULT_PAGE_SIZE,
  INSTITUTION_TYPES,
  MAX_PAGE_SIZE,
  PLAN_TIERS,
  RESERVED_SUBDOMAINS,
  USER_ROLES,
} from '../constants/index.js';

export const uuidSchema = z.string().uuid();

export const SUBDOMAIN_CHARS_REGEX = /^[a-z0-9-]+$/;

export const subdomainSchema = z
  .string()
  .min(3, 'Subdomain must be at least 3 characters')
  .max(63, 'Subdomain cannot exceed 63 characters')
  .toLowerCase()
  .trim()
  .refine((val) => SUBDOMAIN_CHARS_REGEX.test(val) && !val.startsWith('-') && !val.endsWith('-'), {
    message:
      'Subdomain must contain only lowercase alphanumeric characters and hyphens, and cannot start or end with a hyphen',
  })
  .refine((val) => !val.includes('--'), {
    message: 'Subdomain cannot contain consecutive hyphens',
  })
  .refine((val) => !(RESERVED_SUBDOMAINS as readonly string[]).includes(val), {
    message: 'This subdomain is reserved by the platform',
  });

export const institutionTypeSchema = z.enum(INSTITUTION_TYPES);
export const planTierSchema = z.enum(PLAN_TIERS);
export const userRoleSchema = z.enum(USER_ROLES);

export const createTenantSchema = z.object({
  nameBn: z.string().min(1, 'Bangla name is required').max(255).trim(),
  nameEn: z.string().min(1, 'English name is required').max(255).trim(),
  subdomain: subdomainSchema,
  institutionType: institutionTypeSchema.default('SCHOOL'),
  plan: planTierSchema.default('STANDARD'),
});

export const updateTenantSchema = createTenantSchema.partial().omit({ subdomain: true });

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export const poishaAmountSchema = z.bigint().nonnegative();

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type UpdateTenantInput = z.infer<typeof updateTenantSchema>;
