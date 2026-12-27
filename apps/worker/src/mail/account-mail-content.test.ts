import { describe, expect, it } from 'vitest';
import { accountMailContent, type AccountMail } from './account-mail-content';

describe('mails efter et dødsfald', () => {
  const input = { deletedOn: new Date('2027-01-26T10:00:00Z'), name: 'Inger', titles: ['Min fortælling'], given: ['Min fortælling'], death: true };

  // En pårørende må ikke læse, at den afdøde selv har lukket kontoen eller kan fortryde.
  it.each<AccountMail>(['closed', 'reminder', 'handover', 'unclaimed'])('%s taler ikke om den døde som levende', (mail) => {
    const da = accountMailContent(mail, { ...input, locale: 'da' });
    expect(`${da.subject} ${da.text} ${da.html}`).not.toMatch(/har lukket sin konto|Inger kan|Du kan nå at fortryde|din konto|dine bøger|\{\w+\}/i);
    const en = accountMailContent(mail, { ...input, locale: 'en' });
    expect(`${en.subject} ${en.text} ${en.html}`).not.toMatch(/has closed their|Inger can|your account|your books|\{\w+\}/i);
  });
});
