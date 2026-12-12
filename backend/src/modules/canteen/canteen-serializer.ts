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

  // Expose WalletSummary UI aliases without breaking service contracts
  if (typeof record.walletId === 'string' && out.id === undefined) {
    out.id = record.walletId;
  }
  if (
    (typeof record.currentBalanceMinorUnits === 'bigint' ||
      typeof record.currentBalanceMinorUnits === 'number') &&
    out.balanceMinorUnits === undefined
  ) {
    out.balanceMinorUnits = out.currentBalanceMinorUnits;
  }

  // Compute expectedCashMinorUnits on CanteenDailyRegister if omitted
  if (
    typeof out.openingCashMinorUnits === 'number' &&
    typeof out.totalCashSalesMinorUnits === 'number' &&
    out.expectedCashMinorUnits === undefined
  ) {
    out.expectedCashMinorUnits = out.openingCashMinorUnits + out.totalCashSalesMinorUnits;
  }

  return out;
}

/**
 * Recursively converts Prisma BigInt fields in canteen responses into JSON-safe values
 * and populates UI compatibility aliases (`id`, `balanceMinorUnits`, `expectedCashMinorUnits`).
 */
export function serializeCanteenPayload<T>(payload: T): T {
  return serializeValue(payload) as T;
}
