'use client';

import { CloseIcon, MenuIcon } from '@/components/icons';
import { useEffect, useId, useState } from 'react';

type NavLink = { href: string; label: string };

// Menuknap til mobil. Under md er sidens links skjult i toplinjen, og knappen
// folder dem ud i et panel under linjen, så hero'en ikke rykker. Panelet
// lukker ved tryk på et link eller Escape. className er sidens gutter.
export function MobileNav({
  links,
  openLabel,
  closeLabel,
  className,
}: {
  links: NavLink[];
  openLabel: string;
  closeLabel: string;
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
    return () => window.removeEventListener('keydown', onKey);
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
      {/* Mens menuen er åben: et neutralt, sløret slør over siden (et tryk på det
          lukker menuen), og toplinjen får menuens egen farve, så de to hænger
          sammen. Toplinjen har sit eget lag (z-30 på siden) over sløret. */}
      {open && (
        <>
          <div
            aria-hidden="true"
            className="fixed inset-0 -z-10 bg-black/25 backdrop-blur-sm md:hidden"
            onClick={() => setOpen(false)}
          />
          <div aria-hidden="true" className="absolute inset-0 -z-[1] bg-primary md:hidden" />
        </>
      )}
      <div
        id={panelId}
        hidden={!open}
        className={`${className ?? ''} absolute inset-x-0 top-full z-20 border-t border-primary-content/15 bg-primary pt-2 pb-4 md:hidden`}
      >
        <ul className="flex flex-col">
          {links.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                className="flex min-h-12 items-center text-lg font-medium"
                onClick={() => setOpen(false)}
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
