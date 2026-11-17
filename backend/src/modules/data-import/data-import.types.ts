import type { ImportBatchStatus, ImportEntityType, ImportFileType } from '@prisma/client';

export type { ImportBatchStatus, ImportEntityType, ImportFileType };

export interface RowValidationError {
  rowNumber: number;
  column: string;
  field: string;
  message: string;
  rawValue?: string | undefined;
}

export interface RowWarning {
  rowNumber: number;
  column?: string | undefined;
  message: string;
}

export interface DryRunReport {
  batchId: string;
  batchNumber: string;
  entityType: ImportEntityType;
  fileType: ImportFileType;
  fileName: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: RowValidationError[];
  warnings: RowWarning[];
  preview: Record<string, unknown>[];
  canCommit: boolean;
}

export interface CommitResult {
  batchId: string;
  batchNumber: string;
  entityType: ImportEntityType;
  status: ImportBatchStatus;
  committedCount: number;
  entityIds: string[];
  committedAt: string;
  rollbackExpiresAt: string;
}

export interface RollbackResult {
  batchId: string;
  batchNumber: string;
  status: ImportBatchStatus;
  rolledBackCount: number;
  rolledBackAt: string;
}

export interface ImportBatchSummary {
  id: string;
  tenantId: string;
  batchNumber: string;
  entityType: ImportEntityType;
  fileType: ImportFileType;
  fileName: string;
  status: ImportBatchStatus;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  committedAt: string | null;
  rolledBackAt: string | null;
  rollbackWindowHours: number;
  canRollback: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ParsedSheetData {
  headers: string[];
  rows: Record<string, string>[];
  sheetName: string;
}

export interface RowValidationResult<T> {
  isValid: boolean;
  data?: T | undefined;
  errors: RowValidationError[];
  warnings: RowWarning[];
}
