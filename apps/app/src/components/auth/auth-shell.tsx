import { useCallback, useState, type ReactNode } from 'react';
import { onPageHost } from '@storvify/shared';
import { ENV } from 'varlock/env';
import { DK, GB } from 'country-flag-icons/react/3x2';
import { useI18n } from '../../i18n/i18n';
import type { LegalDoc } from '@storvify/shared';
import { LegalModal } from '../ui/legal-modal';
import { ChevronLeftIcon } from '../icons';
import { Logo } from '../ui/logo';

// Rammen om login, opret konto, kodetrinnet og velkomsten. På mobil står
// formularen direkte på siden uden kort, så det hele kan ses uden at scrolle;
// fra sm står den i et kort. På desktop står den i venstre kolonne, og billedet
// fylder højre side; billedet hentes kun, når det vises (public/auth.jpg). Med
// `intro` (velkomsten) er der intet billede: intro'en står til venstre i hele
// kolonnens bredde og formularen i et kort til højre.
// Logoet og linket øverst fører tilbage til landingen på brugerens sprog (på
// mobil kun logoet), og bunden åbner privatliv og vilkår i en modal.
// `switchLink` (login og opret konto) er skiftet til den anden side: på mobil
// står det øverst til højre i stedet for `footer`, fra sm står footer som før.
export function AuthShell({
  children,
  footer,
  switchLink,
  intro,
}: {
  children: ReactNode;
  footer?: ReactNode;
  switchLink?: ReactNode;
  intro?: ReactNode;
}) {
  const { locale, setLocale, t } = useI18n();
  const landing = onPageHost(locale === 'en' ? ENV.WEB_URL_EN : ENV.WEB_URL_DA);
  const [legalDoc, setLegalDoc] = useState<LegalDoc | null>(null);
  const closeLegal = useCallback(() => setLegalDoc(null), []);

  return (
    <div
      className={
        intro ? 'min-h-dvh' : 'min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]'
      }
    >
      <main className="flex min-h-dvh flex-col px-5 py-5 sm:px-8 sm:py-8 lg:px-12 lg:py-10 lg:short:py-4 xl:px-20">
        <header className="flex items-center justify-between gap-4">
          <a href={landing} aria-label={t('auth.toLanding')}>
            <Logo className="block h-7 sm:h-9 2xl:h-11" />
          </a>
          <a
            href={landing}
            className="link link-hover inline-flex items-center gap-1.5 text-[15px] sv-muted max-sm:hidden sm:text-base"
          >
            <ChevronLeftIcon strokeWidth={2} className="size-4" />
            {t('auth.toLanding')}
          </a>
          {switchLink && <div className="sm:hidden">{switchLink}</div>}
        </header>
        <div
          className={
            intro
              ? 'flex flex-1 flex-col justify-center gap-8 py-8 sm:py-10 lg:mx-auto lg:grid lg:w-full lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-center lg:gap-16 lg:short:py-0'
              : 'flex flex-1 flex-col items-center justify-center py-8 sm:py-10'
          }
        >
          {intro && <div className="mx-auto w-full max-w-md lg:max-w-none">{intro}</div>}
          <div className="flex w-full flex-col items-center">
            <section
              className={`w-full max-w-md sm:rounded-box sm:border sm:border-base-300 sm:bg-base-200 sm:p-8 lg:short:p-6 ${
                intro ? '' : 'lg:max-w-sm lg:border-0 lg:bg-transparent lg:p-0 2xl:max-w-md'
              }`}
            >
              {children}
            </section>
            {footer && (
              <p
                className={`mt-6 w-full max-w-md text-center text-base sv-muted sm:text-lg lg:mt-8 lg:short:mt-4 lg:text-base 2xl:text-lg ${
                  intro ? '' : 'lg:max-w-sm 2xl:max-w-md'
                } ${switchLink ? 'max-sm:hidden' : ''}`}
              >
                {footer}
              </p>
            )}
          </div>
        </div>
        <footer className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm sv-muted">
          <span>© {new Date().getFullYear()} Storvify</span>
          <button type="button" className="link link-hover" onClick={() => setLegalDoc('privacy')}>
            {t('auth.privacy')}
          </button>
          <button type="button" className="link link-hover" onClick={() => setLegalDoc('terms')}>
            {t('auth.terms')}
          </button>
          {/* Flaget viser sproget, man skifter til. */}
          <button
            type="button"
            className="opacity-80 transition-opacity hover:opacity-100"
            lang={locale === 'da' ? 'en' : 'da'}
            aria-label={t('auth.switchLocale')}
            title={t('auth.switchLocale')}
            onClick={() => setLocale(locale === 'da' ? 'en' : 'da')}
          >
            {locale === 'da' ? <GB className="block h-3 w-[18px] rounded-[2px]" /> : <DK className="block h-3 w-[18px] rounded-[2px]" />}
          </button>
        </footer>
        {legalDoc && <LegalModal doc={legalDoc} onClose={closeLegal} />}
      </main>
      {!intro && (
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
      )}
    </div>
  );
}
