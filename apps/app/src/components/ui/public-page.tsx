import { onPageHost } from '@storvify/shared';
import type { ComponentType, ReactNode, SVGProps } from 'react';
import { Link } from 'react-router';
import { ENV } from 'varlock/env';
import { useI18n } from '../../i18n/i18n';
import { Logo } from './logo';

/**
 * Siderne for modtageren, der kan åbnes uden login (gavekort og invitationer):
 * logo og evt. "Log ind". Med `about` står "Hvad er Storvify?" i stedet, for
 * gavesiden har allerede "Log ind" under knappen, og modtageren har ikke selv
 * valgt Storvify.
 */
export function PublicPage({
  signedIn,
  about,
  children,
}: {
  signedIn: boolean;
  about?: boolean;
  children: ReactNode;
}) {
  const { locale, t } = useI18n();
  return (
    <div className="flex min-h-dvh flex-col">
      {/* Stregen går helt ud, men logoet står på linje med indholdet. */}
      <header className="border-b border-base-300">
        <div className="mx-auto flex h-16 w-full max-w-[600px] items-center justify-between px-4 sm:px-8">
          <Link to="/" aria-label={t('giftRedeem.home')}>
            <Logo className="h-6 md:h-7" />
          </Link>
          {!signedIn && about && (
            // Ny fane, så gaven stadig er åben, når man har læst.
            <a
              href={onPageHost(locale === 'en' ? ENV.WEB_URL_EN : ENV.WEB_URL_DA)}
              target="_blank"
              rel="noopener"
              className="btn btn-ghost h-11 px-3 text-base font-bold"
            >
              {t('giftRedeem.about')}
            </a>
          )}
          {!signedIn && !about && (
            <Link to="/login" className="btn btn-ghost h-11 px-3 text-base font-bold">
              {t('giftRedeem.signIn')}
            </Link>
          )}
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[600px] flex-1 flex-col gap-7 px-4 pt-7 pb-10 sm:px-8 sm:pt-12">
        {children}
      </main>
    </div>
  );
}

export interface PublicNoticeProps {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  lead?: string;
  signedIn: boolean;
}

/** En besked på en offentlig side (fx en gave eller invitation, der ikke kan bruges) med vej tilbage. */
export function PublicNotice({ icon: Icon, title, lead, signedIn }: PublicNoticeProps) {
  const { t } = useI18n();
  return (
    <PublicPage signedIn={signedIn}>
      <Icon className="size-10 text-primary" />
      <div className="flex flex-col gap-2">
        <h1 className="sv-display text-34 leading-tight sm:text-5xl">{title}</h1>
        {lead && <p className="sv-muted text-19">{lead}</p>}
      </div>
      <Link to="/" className="btn border-0 bg-base-200 hover:bg-base-300 h-14 self-start rounded-full px-7 text-17 font-bold">
        {t(signedIn ? 'nav.toLibrary' : 'giftRedeem.toFront')}
      </Link>
    </PublicPage>
  );
}
