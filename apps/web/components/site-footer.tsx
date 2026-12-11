import { legalSlugs, type Locale } from '@storvify/shared';
import { DK, GB } from 'country-flag-icons/react/3x2';
import { ENV } from 'varlock/env';
import { CookieSettingsButton } from '@/components/meta-pixel';
import { socials } from '@/components/socials';
import { siteUrls } from '@/lib/app-url';
import { content } from '@/lib/content';
import { container } from '@/lib/layout';

const link = 'link-hover inline-flex min-h-11 items-center';

// Footerens bundlinje på alle landingens sider: links til venstre, copyright i
// midten og sociale medier til højre fra xl. Under xl stables de centreret.
// otherLocaleHref er samme side på det andet sprog.
export async function SiteFooterBar({
  locale,
  otherLocaleHref,
  className = '',
}: {
  locale: Locale;
  otherLocaleHref: string;
  className?: string;
}) {
  const t = content[locale];
  const site = await siteUrls();
  const otherLocale = locale === 'da' ? 'en' : 'da';

  return (
    <div
      className={`${container} sv-muted flex flex-col items-center gap-x-8 gap-y-2 pt-8 pb-10 text-center text-[15px] xl:grid xl:grid-cols-[1fr_auto_1fr] ${className}`}
    >
      <nav
        aria-label={t.footer.label}
        className="flex flex-wrap justify-center gap-x-6 gap-y-2 xl:justify-start"
      >
        <a href={`${site[locale]}/${legalSlugs[locale].privacy}`} className={link}>
          {t.footer.privacy}
        </a>
        <a href={`${site[locale]}/${legalSlugs[locale].terms}`} className={link}>
          {t.footer.terms}
        </a>
        {/* Kun når pixlen kører; uden den er der intet at vælge. */}
        {ENV.META_PIXEL_ID && <CookieSettingsButton label={t.footer.cookies} className={`${link} cursor-pointer`} />}
        {/* Flaget viser sproget, man skifter til, som på appens login. */}
        <a
          href={otherLocaleHref}
          lang={otherLocale}
          aria-label={t.footer.otherLanguage}
          title={t.footer.otherLanguage}
          className={`${link} opacity-80 transition-opacity hover:opacity-100`}
        >
          {otherLocale === 'en' ? (
            <GB className="block h-3 w-[18px] rounded-[2px]" />
          ) : (
            <DK className="block h-3 w-[18px] rounded-[2px]" />
          )}
        </a>
      </nav>
      <span>{t.footer.copyright}</span>
      <ul aria-label={t.footer.socialLabel} className="flex gap-0.5 xl:-mr-3 xl:justify-self-end">
        {socials(locale).map(({ name, href, Icon }) => (
          <li key={name}>
            <a
              href={href}
              aria-label={name}
              className="flex size-11 items-center justify-center transition-colors hover:text-primary-content"
            >
              <Icon className="size-5" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
