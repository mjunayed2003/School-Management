import { z } from 'zod';

export const GovReportTypeSchema = z.enum([
  'EMIS_ENROLLMENT',
  'TEACHER_MPO_PROFILE',
  'RESULTS_SUMMARY',
  'INSTITUTION_PROFILE',
]);

export const CreateGovTemplateSchema = z
  .object({
    templateType: GovReportTypeSchema,
    name: z.string().trim().min(1).max(255),
    targetAuthority: z.string().trim().min(1).max(100),
    fieldMappings: z.record(z.string().trim().min(1).max(100), z.string().trim().min(1).max(100)),
    headerConfig: z.record(z.string(), z.unknown()).optional(),
    isActive: z.boolean().optional().default(true),
  })
  .strict();

export const UpdateGovTemplateSchema = CreateGovTemplateSchema.partial().strict();

export const PreviewGovReportSchema = z
  .object({
    templateId: z.string().uuid().optional(),
    templateType: GovReportTypeSchema,
    fieldMappings: z
      .record(z.string().trim().min(1).max(100), z.string().trim().min(1).max(100))
      .optional(),
    branchId: z.string().uuid().optional(),
  })
  .strict();

export const ExportGovReportSchema = PreviewGovReportSchema;

export type CreateGovTemplateDto = z.input<typeof CreateGovTemplateSchema>;
export type UpdateGovTemplateDto = z.input<typeof UpdateGovTemplateSchema>;
export type PreviewGovReportDto = z.input<typeof PreviewGovReportSchema>;
export type ExportGovReportDto = z.input<typeof ExportGovReportSchema>;
