import { z } from 'zod';
import { MigrationEntityType } from '@prisma/client';

export const downloadTemplateQuerySchema = z
  .object({
    entityType: z.nativeEnum(MigrationEntityType),
    lang: z.enum(['en', 'bn', 'both']).default('both').optional(),
  })
  .strict();

export type DownloadTemplateQueryDto = z.infer<typeof downloadTemplateQuerySchema>;

export const dryRunMigrationSchema = z
  .object({
    entityType: z.nativeEnum(MigrationEntityType),
    fileName: z.string().trim().min(1).max(255),
    columnMapping: z.record(z.string(), z.string().trim()),
    rows: z.array(z.record(z.string(), z.unknown())).min(1).max(5000),
  })
  .strict();

export type DryRunMigrationDto = z.infer<typeof dryRunMigrationSchema>;

export const commitMigrationSchema = z
  .object({
    batchId: z.string().uuid(),
  })
  .strict();

export type CommitMigrationDto = z.infer<typeof commitMigrationSchema>;

export const rollbackMigrationSchema = z
  .object({
    batchId: z.string().uuid(),
    reason: z.string().trim().min(3).max(500),
  })
  .strict();

export type RollbackMigrationDto = z.infer<typeof rollbackMigrationSchema>;
