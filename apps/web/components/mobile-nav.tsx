'use client';

import { CloseIcon, GiftIcon, GlobeIcon, MenuIcon } from '@/components/icons';
import { socials } from '@/components/socials';
import type { Locale } from '@storvify/shared';
import { useEffect, useRef, useState, type CSSProperties } from 'react';

type NavLink = { href: string; label: string };

// Menuknap til mobil og tablet. Under lg er sidens links skjult i toplinjen, og knappen
// åbner en menu, der fylder hele skærmen under toplinjen: sidens links i stor
// skrift, indløs gavekort, knappen til at begynde og nederst sprogskift og sociale medier. Menuen lukker ved
// tryk på et link, på krydset eller Escape, og siden bagved kan hverken rulles
// eller nås med Tab imens. className er sidens gutter.
// Fast id: der er én menu pr. side, og useId gav et andet id i browseren end
// på serveren (hydration-fejl i Next).
const panelId = 'mobile-nav';

export function MobileNav({
  locale,
  links,
  cta,
  redeem,
  language,
  openLabel,
  closeLabel,
  socialLabel,
  className,
}: {
  locale: Locale;
  links: NavLink[];
  cta: NavLink;
  // Åbner indløs-modalen (#indlos); menuen lukker først.
  redeem: NavLink;
  language: NavLink & { lang: string };
  openLabel: string;
  closeLabel: string;
  socialLabel: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // Menuen dækker siden, så Tab bliver mellem knappen og menuens links, og
  // Escape giver fokus tilbage til knappen (WCAG 2.4.3).
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
        return;
      }
      if (event.key !== 'Tab' || !button.current || !panel.current) return;
      const items = [button.current, ...panel.current.querySelectorAll<HTMLElement>('a[href]')];
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !items.includes(active as HTMLElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    document.documentElement.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = '';
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className="btn btn-ghost btn-circle -mr-2 -ml-3 size-11 text-primary-content lg:hidden"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? closeLabel : openLabel}
        onClick={() => setOpen((value) => !value)}
      >
        {/* Ikonet drejer rundt mellem menu og kryds (daisyUI swap-rotate). */}
        <span aria-hidden className={`swap swap-rotate ${open ? 'swap-active' : ''}`}>
          <CloseIcon className="swap-on size-6" />
          <MenuIcon className="swap-off size-6" />
        </span>
      </button>
      {/* Fylder resten af skærmen under toplinjen (100dvh minus linjens højde).
          Farverne står som værdier: toplinjen bytter om på primary. */}
      <div
        ref={panel}
        id={panelId}
        hidden={!open}
        className={`${className ?? ''} absolute inset-x-0 top-full z-20 flex h-[calc(100dvh-100%)] flex-col overflow-y-auto rounded-t-[28px] bg-[#45062a] pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-[#fcf6ea] lg:hidden [&[hidden]]:hidden`}
      >
        <ul className="flex flex-col">
          {links.map((link, i) => (
            <li
              key={link.href}
              className="sv-menu-item border-b border-[#fcf6ea]/15"
              style={{ '--i': i } as CSSProperties}
            >
              <a
                href={link.href}
                className="flex min-h-[72px] items-center font-display text-[30px] leading-tight font-bold tracking-[-0.01em]"
                onClick={() => setOpen(false)}
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        <div
          className="sv-menu-item mt-auto flex flex-col gap-6 pt-10"
          style={{ '--i': links.length } as CSSProperties}
        >
          <a
            href={redeem.href}
            onClick={() => setOpen(false)}
            className="-ml-1 flex min-h-11 items-center gap-2 px-1 text-[17px] font-semibold text-[#fcf6ea]"
          >
            <GiftIcon className="size-5" />
            {redeem.label}
          </a>
          <a
            href={cta.href}
            className="flex h-14 items-center justify-center rounded-full bg-[#ff665e] text-[17px] font-bold text-[#45062a]"
          >
            {cta.label}
          </a>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <a
              href={language.href}
              lang={language.lang}
              className="-ml-1 flex min-h-11 items-center gap-2 px-1 text-[16px] font-medium text-[#fcf6ea]/80 transition-colors hover:text-[#fcf6ea]"
            >
              <GlobeIcon className="size-5" />
              {language.label}
            </a>
            <ul aria-label={socialLabel} className="-mr-2.5 flex">
              {socials(locale).map(({ name, href, Icon }) => (
                <li key={name}>
                  <a
                    href={href}
                    aria-label={name}
                    className="flex size-11 items-center justify-center rounded-full text-[#fcf6ea]/80 transition-colors hover:text-[#fcf6ea]"
                  >
                    <Icon className="size-5" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
