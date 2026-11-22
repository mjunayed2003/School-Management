import { z } from 'zod';

export const generateTenantInvoiceSchema = z.object({
  tenantId: z.string().uuid(),
  billingPeriodStart: z.string().datetime(),
  billingPeriodEnd: z.string().datetime(),
  includeSetupFee: z.boolean().default(false).optional(),
  smsUsageUnits: z.number().int().nonnegative().optional(),
  hardwareAddonPoisha: z.number().int().nonnegative().optional(),
});

export type GenerateTenantInvoiceDto = z.infer<typeof generateTenantInvoiceSchema>;

export const generateInvoiceBatchSchema = z.object({
  billingPeriodStart: z.string().datetime(),
  billingPeriodEnd: z.string().datetime(),
});

export type GenerateInvoiceBatchDto = z.infer<typeof generateInvoiceBatchSchema>;
