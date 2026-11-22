import { z } from 'zod';

export const FilterOperatorSchema = z.enum([
  'eq',
  'neq',
  'gt',
  'gte',
  'lt',
  'lte',
  'contains',
  'in',
  'between',
  'is_null',
]);

export const ReportFilterCriterionSchema = z.object({
  field: z.string().min(1).max(100),
  operator: FilterOperatorSchema,
  value: z.any().optional(),
});

export const ReportSortCriterionSchema = z.object({
  field: z.string().min(1).max(100),
  direction: z.enum(['asc', 'desc']),
});

export const ReportQuerySchema = z.object({
  datasetId: z.string().min(1).max(100),
  selectedFields: z.array(z.string().min(1).max(100)).min(1).max(50),
  filters: z.array(ReportFilterCriterionSchema).max(20).optional().default([]),
  sorts: z.array(ReportSortCriterionSchema).max(5).optional().default([]),
  branchId: z.string().uuid().optional(),
  includeSensitive: z.boolean().optional().default(false),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(200).default(50),
});

export type ReportQueryDto = z.input<typeof ReportQuerySchema>;
export type ReportFilterCriterionDto = z.input<typeof ReportFilterCriterionSchema>;
export type ReportSortCriterionDto = z.input<typeof ReportSortCriterionSchema>;
