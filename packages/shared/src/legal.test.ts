import { expect, it } from 'vitest';
import { legal, SUPPORT_EMAIL } from './index';

it('skriver supportadressen i vilkårene om fortrydelsesret', () => {
  for (const { terms } of Object.values(legal)) {
    const section = terms.sections.find((part) => part.id === 'withdrawal');
    expect(section?.body.join(' ')).toContain(SUPPORT_EMAIL);
  }
});
