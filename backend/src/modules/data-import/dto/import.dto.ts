import { z } from 'zod';

export const uploadImportSchema = z
  .object({
    entityType: z.enum(['STUDENT', 'TEACHER', 'GUARDIAN']),
    fileName: z.string().min(1).max(255),
    contentBase64: z.string().min(1, 'Base64 file content is required'),
    fileType: z.enum(['CSV', 'XLSX']).optional(),
  })
  .strict();

export type UploadImportDto = z.infer<typeof uploadImportSchema>;

export const commitBatchSchema = z
  .object({
    confirm: z.boolean().default(true),
    notes: z.string().max(500).optional(),
  })
  .strict();

export type CommitBatchDto = z.infer<typeof commitBatchSchema>;

export const rollbackBatchSchema = z
  .object({
    reason: z.string().min(5, 'A valid reason for rolling back this batch is required').max(500),
  })
  .strict();

export type RollbackBatchDto = z.infer<typeof rollbackBatchSchema>;

export const importBatchQuerySchema = z
  .object({
    entityType: z.enum(['STUDENT', 'TEACHER', 'GUARDIAN']).optional(),
    status: z.enum(['UPLOADED', 'VALIDATED', 'COMMITTED', 'ROLLED_BACK', 'FAILED']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export type ImportBatchQueryDto = z.infer<typeof importBatchQuerySchema>;
