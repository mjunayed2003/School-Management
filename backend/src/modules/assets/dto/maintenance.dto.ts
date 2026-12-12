import { z } from 'zod';

export const createMaintenanceRequestSchema = z.object({
  assetId: z.string().uuid(),
  title: z.string().min(3).max(150),
  description: z.string().min(5).max(2000),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
});

export type CreateMaintenanceRequestDto = z.infer<typeof createMaintenanceRequestSchema>;

export const updateMaintenanceWorkOrderSchema = z.object({
  status: z.enum(['REQUESTED', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(),
  assignedTechnician: z.string().max(150).optional(),
  scheduledDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  completedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  costPartsMinorUnits: z.string().regex(/^\d+$/).optional(),
  costLaborMinorUnits: z.string().regex(/^\d+$/).optional(),
  resolutionNotes: z.string().max(2000).optional(),
  inventoryItemId: z.string().uuid().optional(),
  inventoryStoreId: z.string().uuid().optional(),
  inventoryQuantity: z.number().int().min(1).optional(),
});

export type UpdateMaintenanceWorkOrderDto = z.infer<typeof updateMaintenanceWorkOrderSchema>;

export const createPreventiveScheduleSchema = z.object({
  assetId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  title: z.string().min(3).max(150),
  frequencyDays: z.number().int().min(1).max(1825),
  nextDueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'nextDueDate must be YYYY-MM-DD'),
});

export type CreatePreventiveScheduleDto = z.infer<typeof createPreventiveScheduleSchema>;

export const maintenanceQuerySchema = z.object({
  assetId: z.string().uuid().optional(),
  status: z.enum(['REQUESTED', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  search: z.string().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export type MaintenanceQueryDto = z.infer<typeof maintenanceQuerySchema>;
