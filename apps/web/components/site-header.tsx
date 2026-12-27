import type { Locale } from '@storvify/shared';
import { AccountLink } from '@/components/account-link';
import { MobileNav } from '@/components/mobile-nav';
import { StickyBar } from '@/components/sticky-bar';
import { Wordmark } from '@/components/wordmark';
import { appLinks, siteUrls } from '@/lib/app-url';
import { content, giftSlug, pageSlug, redeemHash, type Subpage } from '@/lib/content';
import { landingExample } from '@/lib/example';
import { container } from '@/lib/layout';
import Image from 'next/image';
import { LOGO } from '@/lib/brand';

// Toplinjen på alle landingens sider. Den sidder fast, gemmer sig når man
// ruller ned, og kommer igen når man ruller op (StickyBar). På forsiden står
// den på creme med det almindelige logo. På gavesiden og undersiderne står den
// på bordeaux med logoet til mørk baggrund, og siden man står på er markeret.
// Appen kender ikke landingens domæne, så sproget sendes med i linket.
export async function SiteHeader({
  locale,
  page,
}: {
  locale: Locale;
  page: 'home' | 'gift' | Subpage;
}) {
  const t = content[locale];
  const otherLocale = locale === 'da' ? 'en' : 'da';
  const app = await appLinks(locale);
  const site = await siteUrls();
  const slugs = { gift: giftSlug, ...pageSlug };
  const pageHref = (key: keyof typeof slugs, l: Locale = locale) => `${site[l]}/${slugs[key][l]}`;
  const links = [
    { key: 'how', href: pageHref('how'), label: t.nav.how },
    // Først når lyden ligger der.
    ...((await landingExample()) ? [{ key: 'listen', href: pageHref('listen'), label: t.nav.listen } as const] : []),
    { key: 'gift', href: pageHref('gift'), label: t.nav.gift },
    { key: 'price', href: pageHref('price'), label: t.nav.price },
  ] as const;

  // Nav-knapperne er tegnet til mørk baggrund. På creme byttes primary og
  // primary-content om her i stedet for at ændre dem.
  const tone =
    page === 'home'
      ? 'bg-base-100 text-base-content [--color-primary:#fcf6ea] [--color-primary-content:#45062a]'
      : 'bg-primary text-primary-content';

  return (
    <>
      {/* Bordeaux bag bjælkens plads på undersiderne, så det ikke er den creme
          side, man ser, mens bjælken glider ned igen øverst på siden. Den står
          under heroen og bjælken, som begge er placeret senere. */}
      {page !== 'home' && (
        <div aria-hidden className="absolute inset-x-0 top-0 h-40 bg-primary" />
      )}
      <StickyBar className={tone}>
      <div
        className={`${container} relative flex flex-wrap items-center justify-between gap-4 py-3 sm:py-4`}
      >
        <a href={page === 'home' ? '#top' : site[locale]} aria-label={t.home}>
          {page === 'home' ? (
            <Image
              src={LOGO}
              width={711}
              height={212}
              alt=""
              priority
              className="h-7 w-auto sm:h-10"
            />
          ) : (
            <Wordmark className="block text-[30px] leading-7 sm:text-[43px] sm:leading-10" />
          )}
        </a>
        <nav
          aria-label={t.nav.label}
          className="flex flex-wrap items-center gap-x-7 gap-y-2 text-base font-medium"
        >
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              aria-current={link.key === page ? 'page' : undefined}
              className="link-hover underline-offset-[6px] max-lg:hidden aria-[current=page]:underline aria-[current=page]:decoration-2"
            >
              {link.label}
            </a>
          ))}
          <AccountLink
            loginHref={app.login}
            appHref={app.home}
            loginLabel={t.login}
            appLabel={t.toApp}
          />
          <MobileNav
            locale={locale}
            links={links.map(({ href, label }) => ({ href, label }))}
            cta={{ href: app.signup, label: t.hero.cta }}
            redeem={{ href: `#${redeemHash[locale]}`, label: t.redeem.link }}
            language={{
              href: page === 'home' ? site[otherLocale] : pageHref(page, otherLocale),
              label: t.footer.otherLanguage,
              lang: otherLocale,
            }}
            openLabel={t.nav.open}
            closeLabel={t.nav.close}
            socialLabel={t.footer.socialLabel}
            className={container}
          />
        </nav>
      </div>
      </StickyBar>
    </>
  );
}
