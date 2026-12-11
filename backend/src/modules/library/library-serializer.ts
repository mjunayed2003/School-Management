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

  // Expose frontend-consistent minor unit aliases without breaking existing schema keys
  if (typeof record.price === 'bigint' || typeof record.price === 'number') {
    const safe =
      typeof record.price === 'bigint' ? toJsonSafeNumberOrString(record.price) : record.price;
    out.price = safe;
    if (out.priceMinorUnits === undefined) {
      out.priceMinorUnits = safe;
    }
  }

  if (
    typeof record.lostProcessingFee === 'bigint' ||
    typeof record.lostProcessingFee === 'number'
  ) {
    const safe =
      typeof record.lostProcessingFee === 'bigint'
        ? toJsonSafeNumberOrString(record.lostProcessingFee)
        : record.lostProcessingFee;
    out.lostProcessingFee = safe;
    if (out.lostProcessingFeeMinorUnits === undefined) {
      out.lostProcessingFeeMinorUnits = safe;
    }
  }

  if (typeof record.fineAmount === 'bigint' || typeof record.fineAmount === 'number') {
    const safe =
      typeof record.fineAmount === 'bigint'
        ? toJsonSafeNumberOrString(record.fineAmount)
        : record.fineAmount;
    out.fineAmount = safe;
    if (out.fineMinorUnits === undefined) {
      out.fineMinorUnits = safe;
    }
  }

  if (typeof record.lostDamageCharge === 'bigint' || typeof record.lostDamageCharge === 'number') {
    const safe =
      typeof record.lostDamageCharge === 'bigint'
        ? toJsonSafeNumberOrString(record.lostDamageCharge)
        : record.lostDamageCharge;
    out.lostDamageCharge = safe;
    if (out.lostDamageChargeMinorUnits === undefined) {
      out.lostDamageChargeMinorUnits = safe;
    }
  }

  return out;
}

/**
 * Recursively converts Prisma BigInt fields in library responses into JSON-safe values
 * while preserving schema keys and exposing minor-unit aliases consumed by the UI.
 */
export function serializeLibraryPayload<T>(payload: T): T {
  return serializeValue(payload) as T;
}
