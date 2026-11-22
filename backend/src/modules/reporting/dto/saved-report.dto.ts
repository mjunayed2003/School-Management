import { z } from 'zod';
import { ReportFilterCriterionSchema, ReportSortCriterionSchema } from './report-query.dto.js';

export const CreateSavedReportSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
  datasetId: z.string().min(1).max(100),
  selectedFields: z.array(z.string().min(1).max(100)).min(1).max(50),
  filters: z.array(ReportFilterCriterionSchema).max(20).optional().default([]),
  sorts: z.array(ReportSortCriterionSchema).max(5).optional().default([]),
  branchId: z.string().uuid().optional(),
  includeSensitive: z.boolean().optional().default(false),
  isPublic: z.boolean().optional().default(false),
});

export const UpdateSavedReportSchema = CreateSavedReportSchema.partial();

export type CreateSavedReportDto = z.input<typeof CreateSavedReportSchema>;
export type UpdateSavedReportDto = z.input<typeof UpdateSavedReportSchema>;
