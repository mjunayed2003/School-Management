import { z } from 'zod';
import { CERTIFICATE_TYPE_CODES } from '@smart-campus/shared';

export const RequestCertificateSchema = z.object({
  studentId: z.string().uuid(),
  typeCode: z.enum(CERTIFICATE_TYPE_CODES),
  academicYearId: z.string().uuid().optional(),
  reason: z.string().max(500).optional(),
  customFields: z.record(z.string(), z.unknown()).optional(),
});

export type RequestCertificateDto = z.infer<typeof RequestCertificateSchema>;
export const requestCertificateSchema = RequestCertificateSchema;

export const ReviewCertificateSchema = z.object({
  notes: z.string().max(500).optional(),
});

export type ReviewCertificateDto = z.infer<typeof ReviewCertificateSchema>;
export const reviewCertificateSchema = ReviewCertificateSchema;

export const ApproveCertificateSchema = z.object({
  notes: z.string().max(500).optional(),
});

export type ApproveCertificateDto = z.infer<typeof ApproveCertificateSchema>;
export const approveCertificateSchema = ApproveCertificateSchema;

export const IssueCertificateSchema = z.object({
  isDuplicate: z.boolean().default(false),
  notes: z.string().max(500).optional(),
});

export type IssueCertificateDto = z.infer<typeof IssueCertificateSchema>;
export const issueCertificateSchema = IssueCertificateSchema;

export const RevokeCertificateSchema = z.object({
  reason: z.string().min(5, 'Revocation reason must be at least 5 characters').max(500),
});

export type RevokeCertificateDto = z.infer<typeof RevokeCertificateSchema>;
export const revokeCertificateSchema = RevokeCertificateSchema;

export const SaveCertificateTemplateSchema = z.object({
  typeCode: z.enum(CERTIFICATE_TYPE_CODES),
  titleBn: z.string().min(2).max(255),
  titleEn: z.string().min(2).max(255),
  bodyTemplateBn: z.string().min(10),
  bodyTemplateEn: z.string().min(10),
  requireDuesCleared: z.boolean().default(false),
  isDefault: z.boolean().default(false),
});

export type SaveCertificateTemplateDto = z.infer<typeof SaveCertificateTemplateSchema>;
export const saveCertificateTemplateSchema = SaveCertificateTemplateSchema;
