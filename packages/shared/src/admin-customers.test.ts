import { describe, expect, it } from 'vitest';
import { IssueGiftSchema, ISSUED_GIFT_EXTRA_PAGES_MAX } from './admin-customers';

const gift = {
  customerId: null,
  recipientName: 'Anna',
  recipientEmail: null,
  message: null,
  delivery: 'print',
  locale: 'da',
  reason: 'compensation',
  note: null,
};

describe('udstedt gavekort', () => {
  it('kan give ekstra sider i trin af 5 op til grænsen, men ikke skæve tal eller mere', () => {
    const ok = (extraPages: number) => IssueGiftSchema.safeParse({ ...gift, extraPages }).success;
    expect(ok(25)).toBe(true);
    expect(ok(ISSUED_GIFT_EXTRA_PAGES_MAX)).toBe(true);
    expect(ok(7)).toBe(false);
    expect(ok(ISSUED_GIFT_EXTRA_PAGES_MAX + 5)).toBe(false);
  });
});
