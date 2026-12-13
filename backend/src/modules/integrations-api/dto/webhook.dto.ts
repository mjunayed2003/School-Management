import { z } from 'zod';
import { ALL_WEBHOOK_EVENTS } from '../integrations-api.constants.js';

export const createWebhookSchema = z
  .object({
    url: z
      .string()
      .trim()
      .url()
      .refine(
        (val) => val.startsWith('https://') || process.env.NODE_ENV === 'test',
        'Webhook URL must use secure HTTPS protocol',
      ),
    events: z.array(z.enum(ALL_WEBHOOK_EVENTS as [string, ...string[]])).min(1),
    branchId: z.string().uuid().optional(),
    description: z.string().trim().max(255).optional(),
    isSandbox: z.boolean().default(false).optional(),
  })
  .strict();

export type CreateWebhookDto = z.infer<typeof createWebhookSchema>;

export const updateWebhookSchema = z
  .object({
    url: z
      .string()
      .trim()
      .url()
      .refine(
        (val) => val.startsWith('https://') || process.env.NODE_ENV === 'test',
        'Webhook URL must use secure HTTPS protocol',
      )
      .optional(),
    events: z
      .array(z.enum(ALL_WEBHOOK_EVENTS as [string, ...string[]]))
      .min(1)
      .optional(),
    isActive: z.boolean().optional(),
    description: z.string().trim().max(255).optional(),
  })
  .strict();

export type UpdateWebhookDto = z.infer<typeof updateWebhookSchema>;

export const testWebhookSchema = z
  .object({
    eventType: z
      .enum(ALL_WEBHOOK_EVENTS as [string, ...string[]])
      .default('student.created')
      .optional(),
  })
  .strict();

export type TestWebhookDto = z.infer<typeof testWebhookSchema>;
