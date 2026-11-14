import { POISHA_PER_BDT } from '../constants/index.js';

/**
 * Converts Bangladeshi Taka (BDT) to integer minor currency units (Poisha).
 * E.g., 1500.50 BDT -> 150050n Poisha.
 */
export function bdtToPoisha(bdt: number): bigint {
  if (!Number.isFinite(bdt)) {
    throw new TypeError('BDT amount must be a finite number');
  }
  return BigInt(Math.round(bdt * Number(POISHA_PER_BDT)));
}

/**
 * Converts integer minor currency units (Poisha) to Bangladeshi Taka (BDT) string with 2 decimal places.
 * E.g., 150050n Poisha -> "1500.50".
 */
export function poishaToBdtString(poisha: bigint): string {
  const isNegative = poisha < 0n;
  const abs = isNegative ? -poisha : poisha;
  const taka = abs / POISHA_PER_BDT;
  const remainder = abs % POISHA_PER_BDT;
  const formattedRemainder = remainder.toString().padStart(2, '0');
  const sign = isNegative ? '-' : '';
  return `${sign}${taka.toString()}.${formattedRemainder}`;
}
