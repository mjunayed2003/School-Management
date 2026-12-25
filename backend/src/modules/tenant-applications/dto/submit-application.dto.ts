import { z } from 'zod';
import { VALID_INSTITUTION_TYPES } from '../tenant-applications.constants.js';

export const submitApplicationSchema = z
  .object({
    nameBn: z
      .string()
      .trim()
      .transform((val) => val.normalize('NFKC'))
      .pipe(z.string().min(2, 'Bangla institution name is required').max(255)),
    nameEn: z
      .string()
      .trim()
      .transform((val) => val.normalize('NFKC'))
      .pipe(z.string().min(2, 'English institution name is required').max(255)),
    institutionType: z
      .enum(VALID_INSTITUTION_TYPES, {
        message: 'Institution type must be one of: kg, school, madrasa, college, polytechnic',
      })
      .optional(),
    institutionTypes: z
      .array(
        z.enum(VALID_INSTITUTION_TYPES, {
          message: 'Institution type must be one of: kg, school, madrasa, college, polytechnic',
        }),
      )
      .min(1, 'Select at least one institution type')
      .max(5, 'At most 5 institution types can be selected')
      .optional(),
    district: z
      .string()
      .trim()
      .transform((val) => val.normalize('NFKC'))
      .pipe(z.string().min(2, 'District is required').max(100)),
    address: z
      .string()
      .trim()
      .transform((val) => val.normalize('NFKC'))
      .pipe(z.string().max(500))
      .optional(),
    studentCountEstimate: z
      .number()
      .int('Student count must be an integer')
      .min(1, 'Student count must be at least 1')
      .max(100000, 'Student count exceeds maximum permitted'),
    contactName: z
      .string()
      .trim()
      .transform((val) => val.normalize('NFKC'))
      .pipe(z.string().min(2, 'Contact person name is required').max(100)),
    contactRole: z
      .string()
      .trim()
      .transform((val) => val.normalize('NFKC'))
      .pipe(z.string().min(2, 'Contact person role is required').max(100)),
    phone: z
      .string()
      .trim()
      .regex(
        /^(\+?880|0)1[3-9]\d{8}$/,
        'Valid Bangladeshi mobile phone number is required (e.g. 017XXXXXXXX or +88017XXXXXXXX)',
      ),
    email: z.string().trim().toLowerCase().email('Valid email address is required').max(255),
    preferredPlan: z.string().trim().toUpperCase().min(1, 'Preferred plan is required').max(50),
    message: z
      .string()
      .trim()
      .transform((val) => val.normalize('NFKC'))
      .pipe(z.string().max(2000))
      .optional(),
    consent: z.literal(true, {
      message: 'You must consent to the privacy policy and terms of service',
    }),
    captchaToken: z.string().trim().min(1, 'Anti-bot CAPTCHA verification token is required'),
    websiteUrl: z.string().optional(), // Honeypot field: must be empty
  })
  .strict() // Deny unknown fields strictly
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

export type SubmitApplicationDto = z.infer<typeof submitApplicationSchema>;
