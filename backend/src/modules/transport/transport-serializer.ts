function isDecimalLike(val: unknown): val is { toNumber: () => number } {
  return (
    val !== null &&
    typeof val === 'object' &&
    typeof (val as { toNumber?: unknown }).toNumber === 'function' &&
    !(val instanceof Date)
  );
}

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
  if (isDecimalLike(val)) {
    return val.toNumber();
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
    // Strip encrypted hardware/document secrets from serialized API payloads
    if (
      key === 'secretCipher' ||
      key === 'nidCipher' ||
      key === 'drivingLicenseCipher' ||
      key === 'policeVerificationCipher' ||
      key === 'medicalCertificateCipher'
    ) {
      continue;
    }
    out[key] = serializeValue(entry);
  }

  return out;
}

/**
 * Recursively converts Prisma BigInt and Decimal values in transport API responses
 * into JSON-safe primitives while stripping internal ciphertext columns.
 */
export function serializeTransportPayload<T>(payload: T): T {
  return serializeValue(payload) as T;
}
