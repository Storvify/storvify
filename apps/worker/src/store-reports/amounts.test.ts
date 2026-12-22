import { describe, expect, it } from 'vitest';
import { purchaseAmounts, refundAmounts } from './amounts';

describe('beløb til butikkerne', () => {
  it('249 kr. er 199,20 kr. plus 49,80 kr. i moms', () => {
    expect(purchaseAmounts(24900)).toEqual({ inclusive: 24900, exclusive: 19920, tax: 4980, net: 19920 });
  });

  it('en delvis refusion meldes med det, der er tilbage uden moms', () => {
    expect(refundAmounts(10000, 14900)).toEqual({ inclusive: 10000, exclusive: 8000, tax: 2000, net: 11920 });
  });

  it('skæve refusioner går op med salget, så intet er tilbage til sidst', () => {
    const first = refundAmounts(3333, 24900 - 3333);
    const second = refundAmounts(3333, 24900 - 6666);
    const last = refundAmounts(24900 - 6666, 0);
    expect(first.exclusive + second.exclusive + last.exclusive).toBe(19920);
    expect(last.net).toBe(0);
  });
});
