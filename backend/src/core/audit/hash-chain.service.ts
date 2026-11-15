import * as crypto from 'node:crypto';

/**
 * Deterministically serializes values with recursively sorted object keys.
 */
export function canonicalStringify(val: unknown): string {
  if (val === null || val === undefined) {
    return '';
  }
  if (val instanceof Date) {
    return val.toISOString();
  }
  if (typeof val !== 'object') {
    return JSON.stringify(val);
  }
  if (Array.isArray(val)) {
    return '[' + val.map((item) => canonicalStringify(item)).join(',') + ']';
  }

  const obj = val as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const pairs = keys.map((key) => `${JSON.stringify(key)}:${canonicalStringify(obj[key])}`);
  return '{' + pairs.join(',') + '}';
}

export interface HashComputationParams {
  tenantId: string;
  sequenceNumber: bigint | number;
  prevHash: string;
  action: string;
  entityType: string;
  entityId: string;
  userId?: string | null | undefined;
  actorRole?: string | null | undefined;
  oldValues?: Record<string, unknown> | null | undefined;
  newValues?: Record<string, unknown> | null | undefined;
  createdAtIso: string;
}

/**
 * Computes a SHA-256 tamper-evident cryptographic hash for an audit log entry.
 */
export function computeAuditLogHash(params: HashComputationParams): string {
  const canonicalPayload = [
    params.tenantId,
    params.sequenceNumber.toString(),
    params.prevHash,
    params.action,
    params.entityType,
    params.entityId,
    params.userId ?? '',
    params.actorRole ?? '',
    canonicalStringify(params.oldValues),
    canonicalStringify(params.newValues),
    params.createdAtIso,
  ].join('|');

  return crypto.createHash('sha256').update(canonicalPayload, 'utf8').digest('hex');
}
