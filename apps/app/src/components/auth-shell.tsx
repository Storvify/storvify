import { useCallback, useState, type ReactNode } from 'react';
import { onPageHost } from '@storvify/shared';
import { ENV } from 'varlock/env';
import logo from '../assets/logo.png';
import { useI18n } from '../i18n/i18n';
import type { LegalDoc } from '@storvify/shared';
import { LegalModal } from './legal-modal';

// Rammen om login, opret konto og kodetrinnet. På mobil står formularen
// direkte på siden uden kort, så det hele kan ses uden at scrolle; fra sm står
// den i et kort. På desktop står den i venstre kolonne, og billedet fylder
// højre side; billedet hentes kun, når det vises (public/auth.jpg).
// Logoet og linket øverst fører tilbage til landingen på brugerens sprog, og
// bunden åbner privatliv og vilkår i en modal.
export function AuthShell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const { locale, setLocale, t } = useI18n();
  const landing = onPageHost(locale === 'en' ? ENV.WEB_URL_EN : ENV.WEB_URL_DA);
  const [legalDoc, setLegalDoc] = useState<LegalDoc | null>(null);
  const closeLegal = useCallback(() => setLegalDoc(null), []);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <main className="flex min-h-dvh flex-col px-5 py-5 sm:px-8 sm:py-8 lg:px-12 lg:py-10 xl:px-20">
        <header className="flex items-center justify-between gap-4">
          <a href={landing} aria-label={t('auth.toLanding')}>
            <img src={logo} alt="Storvify" className="block h-7 sm:h-9 2xl:h-11" />
          </a>
          <a
            href={landing}
            className="link link-hover inline-flex items-center gap-1.5 text-[15px] sv-muted sm:text-base"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
              className="size-4"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
            {t('auth.toLanding')}
          </a>
        </header>
        <div className="flex flex-1 flex-col items-center justify-center py-8 sm:py-10">
          <section className="w-full max-w-md lg:max-w-sm 2xl:max-w-md sm:rounded-box sm:border sm:border-base-300 sm:bg-base-200 sm:p-8 lg:border-0 lg:bg-transparent lg:p-0">
            {children}
          </section>
          {footer && (
            <p className="mt-6 w-full max-w-md text-center text-base sv-muted sm:text-lg lg:mt-8 lg:max-w-sm lg:text-base 2xl:max-w-md 2xl:text-lg">
              {footer}
            </p>
          )}
        </div>
        <footer className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm sv-muted">
          <span>© {new Date().getFullYear()} Storvify</span>
          <button type="button" className="link link-hover" onClick={() => setLegalDoc('privacy')}>
            {t('auth.privacy')}
          </button>
          <button type="button" className="link link-hover" onClick={() => setLegalDoc('terms')}>
            {t('auth.terms')}
          </button>
          <button
            type="button"
            className="link link-hover"
            lang={locale === 'da' ? 'en' : 'da'}
            onClick={() => setLocale(locale === 'da' ? 'en' : 'da')}
          >
            {t('auth.switchLocale')}
          </button>
        </footer>
        {legalDoc && <LegalModal doc={legalDoc} onClose={closeLegal} />}
      </main>
      <div className="sticky top-0 hidden h-dvh p-3 lg:block">
        <picture>
          {/* Kun desktop: en source uden match giver mobilen et tomt billede at hente. */}
          <source media="(min-width: 64rem)" srcSet="/auth.jpg" />
          <img
            src="data:image/gif;base64,R0lGODlhAQABAAAAACw="
            alt=""
            className="h-full w-full rounded-box object-cover object-[55%_30%]"
          />
        </picture>
      </div>
    </div>
  );
}

// Statusfarver er ikke besluttet i designsystemet, så fejlen bruger
// sekundærfarven som kant og står lige over knappen, den hører til.
export function FormError({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-[var(--radius-input)] border border-secondary bg-base-100 px-4 py-3"
    >
      {children}
    </p>
  );
}
