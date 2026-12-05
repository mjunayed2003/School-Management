import { z } from 'zod';

export const documentUploadSchema = z
  .object({
    documentType: z.enum([
      'BIRTH_CERTIFICATE',
      'PREVIOUS_TRANSCRIPT',
      'PHOTO',
      'GUARDIAN_NID',
      'QUOTA_CERTIFICATE',
      'OTHER',
    ]),
    fileName: z.string().min(1).max(255),
    contentBase64: z.string().min(1),
  })
  .strict();

export const publicApplySchema = z
  .object({
    cycleId: z.string().uuid('Invalid admission cycle ID'),
    // Applicant Details
    nameEn: z.string().min(1, 'English name is required').max(150),
    nameBn: z.string().min(1, 'Bangla name is required').max(150),
    nameAr: z.string().max(150).optional().nullable(),
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'dateOfBirth must be in YYYY-MM-DD format'),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
    religion: z
      .enum(['ISLAM', 'HINDUISM', 'BUDDHISM', 'CHRISTIANITY', 'OTHER'])
      .optional()
      .nullable(),
    bloodGroup: z
      .enum([
        'A_POSITIVE',
        'A_NEGATIVE',
        'B_POSITIVE',
        'B_NEGATIVE',
        'AB_POSITIVE',
        'AB_NEGATIVE',
        'O_POSITIVE',
        'O_NEGATIVE',
      ])
      .optional()
      .nullable(),
    birthRegNo: z.string().min(5, 'Valid birth registration number is required').max(50),
    address: z.record(z.string(), z.unknown()).optional().nullable(),
    previousSchool: z.string().max(255).optional().nullable(),
    previousGpa: z.number().min(0).max(5).optional().nullable(),
    categoryId: z.string().uuid().optional().nullable(),

    // Guardian Details
    guardianNameEn: z.string().min(1, 'Guardian English name is required').max(150),
    guardianNameBn: z.string().max(150).optional().nullable(),
    guardianRelationship: z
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
      .default('FATHER'),
    guardianPhone: z.string().min(10, 'Valid Bangladeshi phone number is required').max(20),
    guardianNid: z.string().max(50).optional().nullable(),

    // Document attachments
    documents: z.array(documentUploadSchema).optional().default([]),

    // Anti-bot & honeypot defense
    botToken: z.string().optional().nullable(),
    hpWebsite: z.string().optional().nullable(), // Honeypot: MUST BE EMPTY!
  })
  .strict();

export type PublicApplyDto = z.input<typeof publicApplySchema>;

export const statusCheckSchema = z
  .object({
    trackingCode: z.string().min(6).max(32),
    phoneLast4: z
      .string()
      .regex(/^\d{4}$/, 'Second factor must be the last 4 digits of guardian phone'),
    otp: z.string().optional().nullable(),
  })
  .strict();

export type StatusCheckDto = z.input<typeof statusCheckSchema>;

export const updateApplicationStatusSchema = z
  .object({
    toStatus: z.enum([
      'SUBMITTED',
      'UNDER_REVIEW',
      'TEST_SCHEDULED',
      'TEST_RESULT_ENTERED',
      'SHORTLISTED',
      'WAITLISTED',
      'SELECTED',
      'OFFER_SENT',
      'ACCEPTED',
      'ENROLLED',
      'REJECTED',
      'WITHDRAWN',
    ]),
    note: z.string().max(1000).optional().nullable(),
  })
  .strict();

export type UpdateApplicationStatusDto = z.input<typeof updateApplicationStatusSchema>;

export const enterTestMarksSchema = z
  .object({
    testMarks: z.number().min(0, 'Marks cannot be negative').max(100, 'Max marks 100'),
    testVenue: z.string().max(255).optional().nullable(),
    testRollNumber: z.string().max(50).optional().nullable(),
    testMarksBreakdown: z.record(z.string(), z.unknown()).optional().nullable(),
    note: z.string().max(500).optional().nullable(),
  })
  .strict();

export type EnterTestMarksDto = z.input<typeof enterTestMarksSchema>;

export const updateApplicationDetailsSchema = z
  .object({
    nameEn: z.string().min(1, 'English name is required').max(150).optional(),
    nameBn: z.string().min(1, 'Bangla name is required').max(150).optional(),
    nameAr: z.string().max(150).optional().nullable(),
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'dateOfBirth must be in YYYY-MM-DD format')
      .optional(),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
    religion: z
      .enum(['ISLAM', 'HINDUISM', 'BUDDHISM', 'CHRISTIANITY', 'OTHER'])
      .optional()
      .nullable(),
    bloodGroup: z
      .enum([
        'A_POSITIVE',
        'A_NEGATIVE',
        'B_POSITIVE',
        'B_NEGATIVE',
        'AB_POSITIVE',
        'AB_NEGATIVE',
        'O_POSITIVE',
        'O_NEGATIVE',
      ])
      .optional()
      .nullable(),
    birthRegNo: z.string().min(5).max(50).optional(),
    address: z.record(z.string(), z.unknown()).optional().nullable(),
    previousSchool: z.string().max(255).optional().nullable(),
    previousGpa: z.number().min(0).max(5).optional().nullable(),
    guardianNameEn: z.string().min(1).max(150).optional(),
    guardianNameBn: z.string().max(150).optional().nullable(),
    guardianRelationship: z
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
    guardianPhone: z.string().min(10).max(20).optional(),
    guardianNid: z.string().max(50).optional().nullable(),
    quotaApplied: z.string().max(50).optional().nullable(),
  })
  .strict();

export type UpdateApplicationDetailsDto = z.input<typeof updateApplicationDetailsSchema>;

export const enrollApplicantSchema = z
  .object({
    sectionId: z.string().uuid('Invalid section UUID'),
    rollNumber: z.string().min(1).max(50).optional().nullable(),
    studentCode: z.string().max(50).optional().nullable(),
    calculateFeeBreakdown: z.boolean().optional().default(true),
    allowDirectEnroll: z.boolean().optional().default(false),
  })
  .strict();

export type EnrollApplicantDto = z.input<typeof enrollApplicantSchema>;
