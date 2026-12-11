function toJsonSafeNumberOrString(value: bigint): number | string {
  if (value >= BigInt(Number.MIN_SAFE_INTEGER) && value <= BigInt(Number.MAX_SAFE_INTEGER)) {
    return Number(value);
  }
  return value.toString();
}

function serializeValue(val: unknown): unknown {
  if (typeof val === 'bigint') {
    return toJsonSafeNumberOrString(val);
  }
  if (val === null || val === undefined || val instanceof Date || typeof val !== 'object') {
    return val;
  }
  if (Array.isArray(val)) {
    return val.map((item) => serializeValue(item));
  }

  const record = val as Record<string, unknown>;
  const out: Record<string, unknown> = {};

  for (const [key, entry] of Object.entries(record)) {
    out[key] = serializeValue(entry);
  }

  // Expose aggregated currentStock on InventoryItem payloads when storeStocks are included
  if (Array.isArray(record.storeStocks) && out.currentStock === undefined) {
    out.currentStock = record.storeStocks.reduce((sum: number, s: unknown) => {
      if (
        s &&
        typeof s === 'object' &&
        typeof (s as { quantityOnHand?: unknown }).quantityOnHand === 'number'
      ) {
        return sum + (s as { quantityOnHand: number }).quantityOnHand;
      }
      return sum;
    }, 0);
  }

  // Expose currentStock alias on LowStockAlertItem payloads alongside totalQuantityOnHand
  if (typeof record.totalQuantityOnHand === 'number' && out.currentStock === undefined) {
    out.currentStock = record.totalQuantityOnHand;
  }

  return out;
}

/**
 * Recursively converts Prisma BigInt fields in inventory responses into JSON-safe values
 * and computes convenience stock totals from included store stock rows.
 */
export function serializeInventoryPayload<T>(payload: T): T {
  return serializeValue(payload) as T;
}
