import { describe, expect, it } from 'vitest';
import { bdtToPoisha, poishaToBdtString } from '../utils/currency.js';

describe('Currency Conversion Utilities', () => {
  it('converts decimal BDT to integer Poisha', () => {
    expect(bdtToPoisha(100)).toBe(10000n);
    expect(bdtToPoisha(150.75)).toBe(15075n);
    expect(bdtToPoisha(0)).toBe(0n);
  });

  it('formats integer Poisha to 2-decimal BDT string', () => {
    expect(poishaToBdtString(10000n)).toBe('100.00');
    expect(poishaToBdtString(15075n)).toBe('150.75');
    expect(poishaToBdtString(5n)).toBe('0.05');
    expect(poishaToBdtString(0n)).toBe('0.00');
    expect(poishaToBdtString(-25050n)).toBe('-250.50');
  });

  it('throws TypeError on non-finite BDT input', () => {
    expect(() => bdtToPoisha(Number.NaN)).toThrow(TypeError);
    expect(() => bdtToPoisha(Number.POSITIVE_INFINITY)).toThrow(TypeError);
  });
});
