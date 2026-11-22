import { z } from 'zod';
import { ReportFilterCriterionSchema, ReportSortCriterionSchema } from './report-query.dto.js';

export const RequestReportExportSchema = z.object({
  datasetId: z.string().min(1).max(100),
  reportDefinitionId: z.string().uuid().optional(),
  format: z.enum(['CSV', 'XLSX', 'PDF']).default('CSV'),
  selectedFields: z.array(z.string().min(1).max(100)).min(1).max(50),
  filters: z.array(ReportFilterCriterionSchema).max(20).optional().default([]),
  sorts: z.array(ReportSortCriterionSchema).max(5).optional().default([]),
  branchId: z.string().uuid().optional(),
  includeSensitive: z.boolean().optional().default(false),
});

export type RequestReportExportDto = z.input<typeof RequestReportExportSchema>;
