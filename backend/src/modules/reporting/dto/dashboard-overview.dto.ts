import { z } from 'zod';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const ISO_MONTH_REGEX = /^\d{4}-\d{2}$/;

/**
 * Strict allowlist query schema for GET /api/v1/reporting/dashboard-overview.
 * Rejects any unknown query keys (including tenantId/role spoofing attempts).
 */
export const DashboardOverviewQuerySchema = z
  .object({
    scope: z.enum(['today', 'month']).optional(),
    date: z.string().regex(ISO_DATE_REGEX, 'date must be in YYYY-MM-DD format').optional(),
    month: z.string().regex(ISO_MONTH_REGEX, 'month must be in YYYY-MM format').optional(),
  })
  .strict();

export type DashboardOverviewQueryDto = z.infer<typeof DashboardOverviewQuerySchema>;
