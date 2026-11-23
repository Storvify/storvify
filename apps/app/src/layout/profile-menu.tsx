import { useEffect, useRef, useState, type ComponentType, type SVGProps } from 'react';
import { motion } from 'motion/react';
import { SheetHandle, useDragToClose } from '../components/ui/drag-to-close';
import { Link, useLocation } from 'react-router';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { initials } from '../lib/user';
import { CardIcon, ChevronRightIcon, LogOutIcon, ReceiptIcon, SettingsIcon, UserIcon, UserPlusIcon } from '../components/icons';

type MenuLink = {
  to: string;
  label: 'account.orders' | 'account.payment' | 'account.settings' | 'account.family';
  icon: ComponentType<SVGProps<SVGSVGElement>>;
};

const sections: { title: 'account.section' | 'account.familySection'; links: MenuLink[] }[] = [
  {
    title: 'account.section',
    links: [
      { to: '/orders', label: 'account.orders', icon: ReceiptIcon },
      { to: '/payment', label: 'account.payment', icon: CardIcon },
      { to: '/settings', label: 'account.settings', icon: SettingsIcon },
    ],
  },
  { title: 'account.familySection', links: [{ to: '/family', label: 'account.family', icon: UserPlusIcon }] },
];

function Avatar({ name, className }: { name: string | null; className: string }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full bg-secondary font-bold text-secondary-content ${className}`}>
      {name ? initials(name) : <UserIcon className="size-1/2" />}
    </span>
  );
}

// Dropdown fra md og op, bottom sheet på mobil. Lukker ved klik udenfor, Escape og sideskift.
export function ProfileMenu({ name, email }: { name: string | null; email: string | null }) {
  const { t } = useI18n();
  const { key } = useLocation();
  // Menuen hører til den navigation, den blev åbnet i. Ved enhver navigation
  // (også tilbage-knappen) nulstilles den, så den ikke åbner igen, når man
  // vender tilbage til siden.
  const [openOn, setOpenOn] = useState<string | null>(null);
  if (openOn !== null && openOn !== key) setOpenOn(null);
  const open = openOn === key;
  const setOpen = (value: boolean) => setOpenOn(value ? key : null);
  // Arket på mobil lukkes også ved at trække det langt ned.
  const drag = useDragToClose(() => setOpen(false), { query: '(max-width: 767px)' });
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpenOn(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenOn(null);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Bundmenuen på mobil er modal: siden bagved må ikke kunne scrolle.
  useEffect(() => {
    if (!open || !window.matchMedia('(max-width: 767px)').matches) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const heading = name ?? email ?? t('account.guest');
  const subline = name ? email : null;
  const logout = () => supabase.auth.signOut();

  return (
    <div ref={ref} className="group relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={t('account.menu')}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls="profilmenu"
        // Samme højde som "Ny bog" (48px) fra md. Ingen hover- eller aktiv-effekt, heller ikke når menuen er åben.
        className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-secondary text-13 font-bold text-secondary-content focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-primary md:size-12 md:text-base"
      >
        {name ? initials(name) : <UserIcon className="size-4" />}
      </button>
      {!open && (
        <span
          role="tooltip"
          className="pointer-events-none absolute right-0 top-full z-50 mt-2.5 hidden whitespace-nowrap rounded-[10px] bg-primary px-3 py-1.5 text-sm font-medium text-primary-content opacity-0 transition-opacity group-hover:opacity-100 group-hover:delay-400 md:block"
        >
          {t('account.menu')}
        </span>
      )}

      {open && (
        <>
          <div
            id="profilmenu"
            aria-label={t('account.menuLabel')}
            className="absolute right-0 top-full z-50 mt-3 hidden w-[360px] flex-col rounded-box border border-base-300 bg-base-100 p-2 text-base shadow-[0_16px_40px_rgba(69,6,42,0.14),0_2px_6px_rgba(69,6,42,0.06)] md:flex"
          >
            <div className="flex items-center gap-3.5 px-3.5 pb-[18px] pt-4">
              <Avatar name={name} className="size-14 text-19" />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="sv-display text-19 leading-tight tracking-normal">{heading}</span>
                {subline && <span className="sv-muted truncate text-sm">{subline}</span>}
              </div>
            </div>
            {sections.map((section) => (
              <nav key={section.title} aria-label={t(section.title)} className="flex flex-col border-t border-base-300 py-2">
                <span className="sv-eyebrow px-3.5 pb-1 pt-1.5 text-xs">{t(section.title)}</span>
                {section.links.map(({ to, label, icon: Icon }) => (
                  <Link key={to} to={to} className="flex min-h-12 items-center gap-3.5 rounded-[14px] px-3.5 font-medium hover:bg-base-200 focus-visible:bg-base-200">
                    <Icon className="size-5" />
                    {t(label)}
                  </Link>
                ))}
              </nav>
            ))}
            <div className="border-t border-base-300 pt-2">
              <button
                type="button"
                onClick={logout}
                className="flex min-h-12 w-full cursor-pointer items-center gap-3.5 rounded-[14px] px-3.5 text-left font-medium hover:bg-base-200 focus-visible:bg-base-200"
              >
                <LogOutIcon className="size-5" />
                {t('logout')}
              </button>
            </div>
          </div>

          <div className="fixed inset-0 z-50 md:hidden">
            <button
              type="button"
              aria-label={t('account.closeMenu')}
              onClick={() => setOpen(false)}
              className="sv-overlay absolute inset-0"
            />
            <motion.section
              {...drag.sheet}
              role="dialog"
              aria-modal="true"
              aria-labelledby="sheet-navn"
              className="absolute inset-x-0 bottom-0 flex flex-col rounded-t-[28px] bg-base-100 px-4 pb-6 pt-2.5 text-17 shadow-[0_-8px_32px_rgba(43,2,25,0.18)]"
            >
              <div {...drag.handle} className="-mx-4 -mt-2.5 mb-1 flex justify-center pb-4 pt-3">
                <SheetHandle />
              </div>
              <div className="flex items-center gap-3.5 px-1 pb-[18px] pt-1">
                <Avatar name={name} className="size-14 text-19" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span id="sheet-navn" className="sv-display text-xl leading-tight tracking-normal">
                    {heading}
                  </span>
                  {subline && <span className="sv-muted truncate text-15">{subline}</span>}
                </div>
              </div>
              {sections.map((section) => (
                <nav key={section.title} aria-label={t(section.title)} className="flex flex-col border-t border-base-300 py-2">
                  <span className="sv-eyebrow px-1 pb-0.5 pt-1.5 text-xs">{t(section.title)}</span>
                  {section.links.map(({ to, label, icon: Icon }) => (
                    <Link key={to} to={to} className="flex min-h-14 items-center gap-4 px-1 font-medium">
                      <Icon className="size-[22px]" />
                      {t(label)}
                      <ChevronRightIcon className="ml-auto size-5 opacity-60" />
                    </Link>
                  ))}
                </nav>
              ))}
              <div className="border-t border-base-300 pt-2">
                <button type="button" onClick={logout} className="flex min-h-14 w-full items-center gap-4 px-1 text-left font-medium">
                  <LogOutIcon className="size-[22px]" />
                  {t('logout')}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="btn border-0 bg-base-200 hover:bg-base-300 mt-3 h-[52px] text-17 font-bold"
              >
                {t('account.close')}
              </button>
            </motion.section>
          </div>
        </>
      )}
    </div>
  );
}
