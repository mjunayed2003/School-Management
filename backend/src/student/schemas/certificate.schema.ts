import { z } from 'zod';

export const createCertificateTemplateSchema = z.object({
  type: z.enum(['ID_CARD', 'TESTIMONIAL', 'TC', 'CHARACTER_CERTIFICATE', 'ADMIT_CARD']),
  name: z.string().min(2, 'Template name is required'),
  htmlContent: z.string().min(10, 'HTML template content is required'),
  orientation: z.enum(['PORTRAIT', 'LANDSCAPE']).default('PORTRAIT'),
  isDefault: z.boolean().default(false),
});
export type CreateCertificateTemplateDto = z.infer<typeof createCertificateTemplateSchema>;

export const generateBatchCertificateSchema = z.object({
  type: z.enum(['ID_CARD', 'TESTIMONIAL', 'TC', 'CHARACTER_CERTIFICATE']),
  sessionId: z.string().uuid(),
  classId: z.string().uuid().optional(),
  sectionId: z.string().uuid().optional(),
  studentIds: z.array(z.string().uuid()).optional(),
});
export type GenerateBatchCertificateDto = z.infer<typeof generateBatchCertificateSchema>;

