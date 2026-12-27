import { SUPPORT_EMAIL } from '@storvify/shared';
import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useI18n } from '../../i18n/i18n';
import { ChevronLeftIcon } from '../icons';

const SECTIONS = ['when', 'included', 'allowed', 'deleted', 'regret'] as const;

/**
 * Åbner forklaringen i samme modal og går tilbage til linket igen. Skjul resten
 * af modalen imens, og fjern den ikke, så valg og flueben bliver stående.
 */
export function useHandoverDetails() {
  const [reading, setReading] = useState(false);
  const link = useRef<HTMLElement | null>(null);
  return {
    reading,
    open: (event: MouseEvent<HTMLElement>) => {
      link.current = event.currentTarget;
      setReading(true);
    },
    back: () => {
      setReading(false);
      requestAnimationFrame(() => link.current?.focus());
    },
  };
}

/** Linket under fluebenet. Står uden for dets label, ellers sætter et tryk fluebenet. */
export function HandoverDetailsLink({ onClick }: { onClick: (event: MouseEvent<HTMLElement>) => void }) {
  const { t } = useI18n();
  return (
    <button type="button" onClick={onClick} className="link ml-9 min-h-11 self-start text-left text-15 font-medium">
      {t('handoverDetails.link')}
    </button>
  );
}

/** Hvad man siger ja til, når en bog gives videre (docs/DOMAIN.md, "Giv bogen videre"). */
export function HandoverDetails({ handle, onBack }: { handle: ReactNode; onBack: () => void }) {
  const { t } = useI18n();
  return (
    <div>
      {handle}
      <button
        type="button"
        autoFocus
        onClick={onBack}
        className="btn h-11 rounded-full border-0 bg-base-200 pl-3 pr-5 text-base font-bold hover:bg-base-300"
      >
        <ChevronLeftIcon className="size-5" />
        {t('handover.back')}
      </button>
      <h2 className="mt-5 text-22 font-bold leading-tight">{t('handoverDetails.title')}</h2>
      <dl className="mt-5 flex flex-col gap-5">
        {SECTIONS.map((section) => (
          <div key={section}>
            <dt className="font-bold">{t(`handoverDetails.${section}`)}</dt>
            <dd className="mt-1 leading-relaxed [overflow-wrap:anywhere]">
              {t(`handoverDetails.${section}Text`, { email: SUPPORT_EMAIL })}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
