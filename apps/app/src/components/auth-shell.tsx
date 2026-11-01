import type { ReactNode } from 'react';
import { ENV } from 'varlock/env';
import logo from '../assets/logo.png';
import { useI18n } from '../i18n/i18n';

// Rammen om login, opret konto og kodetrinnet. På mobil står formularen i et
// kort midt på siden. På desktop står den i venstre kolonne, og billedet fylder
// højre side; billedet hentes kun, når det vises (public/auth.jpg).
// Logoet og linket øverst fører tilbage til landingen på brugerens sprog, og
// bunden linker til privatliv og vilkår dér.
export function AuthShell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const { locale, setLocale, t } = useI18n();
  const landing = locale === 'en' ? ENV.WEB_URL_EN : ENV.WEB_URL_DA;

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <main className="flex min-h-dvh flex-col px-4 py-12 lg:px-12 lg:py-10 xl:px-20">
        <header className="flex items-center justify-between gap-4">
          <a href={landing} aria-label={t('auth.toLanding')}>
            <img src={logo} alt="Storvify" className="h-9 lg:h-11" />
          </a>
          <a href={landing} className="link link-hover inline-flex items-center gap-1.5 sv-muted">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-4">
              <path d="m15 18-6-6 6-6" />
            </svg>
            {t('auth.toLanding')}
          </a>
        </header>
        <div className="flex flex-1 flex-col items-center justify-center py-10">
          <section className="w-full max-w-md rounded-box border border-base-300 bg-base-200 p-6 sm:p-8 lg:border-0 lg:bg-transparent lg:p-0">
            {children}
          </section>
          {footer && <p className="mt-6 w-full max-w-md text-center text-lg sv-muted lg:mt-8">{footer}</p>}
        </div>
        <footer className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm sv-muted">
          <span>© {new Date().getFullYear()} Storvify</span>
          <a href={`${landing}${t('auth.privacyPath')}`} className="link link-hover">
            {t('auth.privacy')}
          </a>
          <a href={`${landing}${t('auth.termsPath')}`} className="link link-hover">
            {t('auth.terms')}
          </a>
          <button
            type="button"
            className="link link-hover"
            lang={locale === 'da' ? 'en' : 'da'}
            onClick={() => setLocale(locale === 'da' ? 'en' : 'da')}
          >
            {t('auth.switchLocale')}
          </button>
        </footer>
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
    <p role="alert" className="rounded-[var(--radius-input)] border border-secondary bg-base-100 px-4 py-3">
      {children}
    </p>
  );
}
