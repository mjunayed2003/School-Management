import { z } from 'zod';

export const GovReportTypeSchema = z.enum([
  'EMIS_ENROLLMENT',
  'TEACHER_MPO_PROFILE',
  'RESULTS_SUMMARY',
  'INSTITUTION_PROFILE',
]);

export const CreateGovTemplateSchema = z.object({
  templateType: GovReportTypeSchema,
  name: z.string().min(1).max(255),
  targetAuthority: z.string().min(1).max(100),
  fieldMappings: z.record(z.string(), z.string()), // targetColumn -> sourceField
  headerConfig: z.record(z.string(), z.any()).optional(),
  isActive: z.boolean().optional().default(true),
});

export const UpdateGovTemplateSchema = CreateGovTemplateSchema.partial();

export const PreviewGovReportSchema = z.object({
  templateId: z.string().uuid().optional(),
  templateType: GovReportTypeSchema,
  fieldMappings: z.record(z.string(), z.string()).optional(),
  branchId: z.string().uuid().optional(),
});

export type CreateGovTemplateDto = z.input<typeof CreateGovTemplateSchema>;
export type UpdateGovTemplateDto = z.input<typeof UpdateGovTemplateSchema>;
export type PreviewGovReportDto = z.input<typeof PreviewGovReportSchema>;
