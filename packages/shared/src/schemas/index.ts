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

export const APPLICATION_INSTITUTION_TYPES = [
  'kg',
  'school',
  'madrasa',
  'college',
  'polytechnic',
] as const;

export const BD_MOBILE_REGEX = /^(\+?880|0)1[3-9]\d{8}$/;

export const tenantApplicationInputSchema = z
  .object({
    nameBn: z.string().trim().min(2, 'Bangla institution name is required').max(255),
    nameEn: z.string().trim().min(2, 'English institution name is required').max(255),
    institutionType: z
      .enum(APPLICATION_INSTITUTION_TYPES, {
        message: 'Institution type must be one of: kg, school, madrasa, college, polytechnic',
      })
      .optional(),
    institutionTypes: z
      .array(
        z.enum(APPLICATION_INSTITUTION_TYPES, {
          message: 'Institution type must be one of: kg, school, madrasa, college, polytechnic',
        }),
      )
      .min(1, 'Select at least one institution type')
      .max(5, 'At most 5 institution types can be selected')
      .optional(),
    district: z.string().trim().min(2, 'District is required').max(100),
    address: z.string().trim().max(500).optional(),
    studentCountEstimate: z
      .number()
      .int('Student count must be an integer')
      .min(1, 'Student count must be at least 1')
      .max(100000, 'Student count cannot exceed 100,000'),
    contactName: z.string().trim().min(2, 'Contact person name is required').max(100),
    contactRole: z.string().trim().min(2, 'Contact person role is required').max(100),
    phone: z.string().trim().regex(BD_MOBILE_REGEX, 'Valid Bangladeshi mobile number required'),
    email: z.string().trim().toLowerCase().email('Valid email address is required').max(255),
    preferredPlan: z.string().trim().toUpperCase().min(1, 'Preferred plan is required').max(50),
    message: z.string().trim().max(2000).optional(),
    consent: z.literal(true, {
      message: 'You must consent to the privacy policy and terms of service',
    }),
    captchaToken: z.string().trim().min(1, 'Anti-bot verification token is required'),
    websiteUrl: z.string().optional(),
  })
  .strict()
  .refine(
    (data) =>
      Boolean(data.institutionType || (data.institutionTypes && data.institutionTypes.length > 0)),
    {
      message: 'Select at least one institution type',
      path: ['institutionTypes'],
    },
  )
  .transform((data) => {
    const rawList =
      data.institutionTypes && data.institutionTypes.length > 0
        ? data.institutionTypes
        : data.institutionType
          ? [data.institutionType]
          : [];
    const deduped = Array.from(new Set(rawList));
    const primary =
      data.institutionType && deduped.includes(data.institutionType)
        ? data.institutionType
        : deduped[0]!;
    return {
      ...data,
      institutionType: primary,
      institutionTypes: deduped,
    };
  });

export type TenantApplicationInput = z.infer<typeof tenantApplicationInputSchema>;

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type UpdateTenantInput = z.infer<typeof updateTenantSchema>;
