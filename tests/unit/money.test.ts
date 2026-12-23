import { describe, expect, it } from 'vitest';
import { addDzd, subtractDzd, toDzd } from '@/lib/money';

describe('integer DZD money utilities', () => {
  it('parses exact integer DZD amounts', () => {
    expect(toDzd(1500)).toBe(1500n);
    expect(toDzd('25000')).toBe(25000n);
    expect(toDzd(0n)).toBe(0n);
  });

  it('rejects floating-point and malformed amounts', () => {
    expect(() => toDzd(1500.5)).toThrow(RangeError);
    expect(() => toDzd('1500.00')).toThrow(RangeError);
    expect(() => toDzd('1500 DZD')).toThrow(RangeError);
  });

  it('adds and subtracts without floating-point drift', () => {
    expect(addDzd(toDzd(120000), toDzd(3500))).toBe(123500n);
    expect(subtractDzd(toDzd(120000), toDzd(20000))).toBe(100000n);
  });
});
