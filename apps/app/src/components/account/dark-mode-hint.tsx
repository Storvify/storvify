import { useProfile, useUpdateDisplay } from '@storvify/api-client';
import { useState } from 'react';
import { useI18n } from '../../i18n/i18n';
import { useSystemDark } from '../../lib/theme';
import { guideSeen, markGuideSeen } from '../../lib/guide-seen';
import { ThemeIcon } from '../icons';

// Temaet er ikke en del af onboardingen (4. dec. 2026). Står enheden i mørk
// visning, men Storvify i lys, spørges der i stedet her, om appen skal følge
// enheden. Svaret huskes på enheden, så spørgsmålet kun kommer én gang.
const SEEN_KEY = 'storvify.darkModeHint';

export function DarkModeHint({ userId }: { userId: string }) {
  const { t } = useI18n();
  const profile = useProfile(userId).data;
  const systemDark = useSystemDark();
  const update = useUpdateDisplay(userId);
  const [seen, setSeen] = useState(() => guideSeen(SEEN_KEY));

  if (seen || !systemDark || !profile?.onboarded || profile.theme !== 'light') return null;

  const close = () => {
    markGuideSeen(SEEN_KEY);
    setSeen(true);
  };

  return (
    <section
      aria-labelledby="moerk-visning"
      className="flex flex-col gap-4 rounded-box bg-base-200 p-5 md:flex-row md:items-center md:gap-6 md:px-8"
    >
      <span className="hidden size-11 shrink-0 items-center justify-center rounded-full bg-base-100 md:flex">
        <ThemeIcon className="size-5" />
      </span>
      <div className="flex flex-col gap-0.5">
        <h2 id="moerk-visning" className="text-17 font-bold leading-tight">
          {t('darkHint.title')}
        </h2>
        <p className="sv-muted text-15 leading-snug">{t('darkHint.text')}</p>
      </div>
      <div className="flex gap-2 md:ml-auto">
        <button type="button" onClick={close} className="btn btn-ghost rounded-full">
          {t('darkHint.no')}
        </button>
        <button
          type="button"
          onClick={() => {
            update.mutate({ theme: 'system' });
            close();
          }}
          className="btn btn-primary rounded-full px-6"
        >
          {t('darkHint.yes')}
        </button>
      </div>
    </section>
  );
}
