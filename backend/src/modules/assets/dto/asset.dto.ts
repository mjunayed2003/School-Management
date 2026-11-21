import { z } from 'zod';

export const createAssetSchema = z.object({
  assetTag: z.string().min(2).max(100),
  name: z.string().min(2).max(150),
  nameBn: z.string().max(150).optional(),
  categoryId: z.string().uuid(),
  purchaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'purchaseDate must be YYYY-MM-DD'),
  purchaseCostMinorUnits: z
    .string()
    .regex(/^\d+$/, 'purchaseCostMinorUnits must be positive integer string'),
  salvageValueMinorUnits: z.string().regex(/^\d+$/).default('0'),
  usefulLifeMonths: z.number().int().min(1).max(600).optional(),
  depreciationMethod: z.enum(['STRAIGHT_LINE', 'REDUCING_BALANCE', 'NONE']).optional(),
  locationRoomId: z.string().uuid().optional(),
  locationDescription: z.string().max(255).optional(),
  custodianUserId: z.string().uuid().optional(),
  department: z.string().max(100).optional(),
  serialNumber: z.string().max(100).optional(),
  supplier: z.string().max(150).optional(),
  warrantyExpiryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  insuranceExpiryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  invoiceNumber: z.string().max(100).optional(),
  notes: z.string().max(2000).optional(),
});

export type CreateAssetDto = z.input<typeof createAssetSchema>;

export const updateAssetSchema = z.object({
  name: z.string().min(2).max(150).optional(),
  nameBn: z.string().max(150).optional(),
  categoryId: z.string().uuid().optional(),
  locationRoomId: z.string().uuid().nullable().optional(),
  locationDescription: z.string().max(255).nullable().optional(),
  custodianUserId: z.string().uuid().nullable().optional(),
  department: z.string().max(100).nullable().optional(),
  status: z
    .enum(['IN_USE', 'IN_STORE', 'UNDER_MAINTENANCE', 'DISPOSED', 'WRITTEN_OFF', 'LOST'])
    .optional(),
  serialNumber: z.string().max(100).nullable().optional(),
  supplier: z.string().max(150).nullable().optional(),
  warrantyExpiryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  insuranceExpiryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  invoiceNumber: z.string().max(100).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export type UpdateAssetDto = z.infer<typeof updateAssetSchema>;

export const assetQuerySchema = z.object({
  categoryId: z.string().uuid().optional(),
  status: z
    .enum(['IN_USE', 'IN_STORE', 'UNDER_MAINTENANCE', 'DISPOSED', 'WRITTEN_OFF', 'LOST'])
    .optional(),
  custodianUserId: z.string().uuid().optional(),
  locationRoomId: z.string().uuid().optional(),
  department: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type AssetQueryDto = z.infer<typeof assetQuerySchema>;

export const uploadAssetDocumentSchema = z.object({
  fileName: z.string().min(1).max(255),
  fileContentBase64: z.string().min(1),
});

export type UploadAssetDocumentDto = z.infer<typeof uploadAssetDocumentSchema>;
