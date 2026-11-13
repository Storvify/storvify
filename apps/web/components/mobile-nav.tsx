'use client';

import { CloseIcon, MenuIcon } from '@/components/icons';
import { socials } from '@/components/socials';
import { useEffect, useId, useState, type CSSProperties } from 'react';

type NavLink = { href: string; label: string };

// Menuknap til mobil. Under md er sidens links skjult i toplinjen, og knappen
// åbner en menu, der fylder hele skærmen under toplinjen: sidens links i stor
// skrift, knappen til at begynde og sociale medier nederst. Menuen lukker ved
// tryk på et link, på krydset eller Escape, og siden bagved kan ikke rulles
// imens. className er sidens gutter.
export function MobileNav({
  links,
  cta,
  openLabel,
  closeLabel,
  socialLabel,
  className,
}: {
  links: NavLink[];
  cta: NavLink;
  openLabel: string;
  closeLabel: string;
  socialLabel: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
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
        type="button"
        className="btn btn-ghost btn-circle -mr-2 -ml-3 size-11 text-primary-content md:hidden"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? closeLabel : openLabel}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <CloseIcon className="size-6" /> : <MenuIcon className="size-6" />}
      </button>
      {/* Fylder resten af skærmen under toplinjen (100dvh minus linjens højde).
          Farverne står som værdier: toplinjen bytter om på primary. */}
      <div
        id={panelId}
        hidden={!open}
        className={`${className ?? ''} absolute inset-x-0 top-full z-20 flex h-[calc(100dvh-100%)] flex-col overflow-y-auto rounded-t-[28px] bg-[#45062a] pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-[#fcf6ea] md:hidden [&[hidden]]:hidden`}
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
            href={cta.href}
            className="flex h-14 items-center justify-center rounded-full bg-[#ff665e] text-[17px] font-bold text-[#45062a]"
          >
            {cta.label}
          </a>
          <ul aria-label={socialLabel} className="-mx-3 flex justify-between">
            {socials.map(({ name, href, Icon }) => (
              <li key={name}>
                <a
                  href={href}
                  aria-label={name}
                  className="flex size-12 items-center justify-center rounded-full text-[#fcf6ea]/80 transition-colors hover:text-[#fcf6ea]"
                >
                  <Icon className="size-[22px]" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
