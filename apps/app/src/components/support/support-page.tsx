import { ApiError } from '@storvify/api-client';
import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useI18n } from '../../i18n/i18n';
import { ChevronLeftIcon, ChevronRightIcon, CircleCheckIcon } from '../icons';

// Fælles for undersiderne til Hjælp (feedback og kontakt): brødkrumme fra md
// og op, tilbage-link på mobil, overskrift og tak-beskeden efter afsendelse.
export function SupportPage({
  title,
  lead,
  narrow = false,
  children,
}: {
  title: string;
  lead: ReactNode;
  /** Feedback er én smal kolonne i midten; kontakt har en sidekolonne. */
  narrow?: boolean;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className={`flex flex-col gap-8 md:gap-10 ${narrow ? 'mx-auto w-full max-w-[760px]' : ''}`}>
      <Link to="/help" className="-ml-1.5 -mt-3 flex min-h-11 items-center gap-1 self-start text-base font-bold md:hidden">
        <ChevronLeftIcon className="size-[22px]" />
        {t('nav.help')}
      </Link>
      <nav aria-label={t('support.breadcrumb')} className="sv-muted hidden items-center gap-1.5 text-15 md:flex">
        <Link to="/help" className="underline underline-offset-[3px]">
          {t('nav.help')}
        </Link>
        <ChevronRightIcon className="size-4" />
        <span aria-current="page">{title}</span>
      </nav>
      <div className="-mt-4 flex flex-col gap-2 md:-mt-2">
        <h1 className="sv-display text-34 leading-tight md:text-5xl">{title}</h1>
        <p className="sv-muted max-w-[640px] text-lg md:text-xl">{lead}</p>
      </div>
      {children}
    </div>
  );
}

/** Tak-beskeden. Uden action er knappen "Tilbage til Hjælp". */
export function SentMessage({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: { to: string; label: string };
}) {
  const { t } = useI18n();
  // Formularen forsvinder, så beskeden skal ses fra toppen.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);
  return (
    <div role="status" className="flex flex-col items-start gap-4 rounded-box bg-base-200 px-5 py-7 md:px-8">
      <CircleCheckIcon className="size-10 text-primary" />
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-bold leading-tight">{title}</h2>
        <p className="sv-muted text-17">{text}</p>
      </div>
      <Link to={action?.to ?? '/help'} className="btn btn-primary h-auto min-h-12 px-6 text-base font-bold">
        {action?.label ?? t('support.backToHelp')}
      </Link>
    </div>
  );
}

/** Pille til et valg (radio eller checkbox), som i designet. */
export const choiceClass =
  'group relative flex min-h-11 cursor-pointer items-center gap-1.5 rounded-field border border-base-content/50 px-[18px] text-base font-medium has-checked:border-primary has-checked:bg-primary has-checked:font-bold has-checked:text-primary-content has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary';

export const fieldClass =
  'w-full rounded-[12px] border border-base-content/50 bg-base-100 px-4 text-17 aria-invalid:border-error focus:outline-2 focus:outline-offset-2 focus:outline-primary';

export const labelClass = 'text-base font-bold leading-snug';

/** Fejlteksten efter en mislykket afsendelse. 429 er api'ens rate-limit. */
export function sendErrorKey(error: unknown): 'support.tooMany' | 'support.error' {
  return error instanceof ApiError && error.status === 429 ? 'support.tooMany' : 'support.error';
}
