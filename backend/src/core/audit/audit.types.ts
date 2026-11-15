import type { AuditLog } from '@prisma/client';

export const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

export interface AuditEntryInput {
  tenantId: string;
  userId?: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface HashChainVerificationResult {
  isValid: boolean;
  totalRecords: number;
  verifiedUpToSequence: bigint;
  latestHash: string | null;
  error?: {
    sequenceNumber: bigint;
    recordId: string;
    reason: string;
    expectedHash: string;
    actualHash: string;
  };
}

export interface AuditedMetadata {
  action: string;
  entityType: string;
  extractEntityId?: (req: unknown, result: unknown) => string;
}

export type { AuditLog };
