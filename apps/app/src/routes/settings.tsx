import { useProfile, useUpdateDisplay, useUpdateLocale } from '@storvify/api-client';
import { LocaleSchema, type Locale, type UpdateDisplay } from '@storvify/shared';
import type { Session } from '@supabase/supabase-js';
import { useEffect, useRef, useState, type ComponentType, type ReactNode, type SVGProps } from 'react';
import { Link, useOutletContext } from 'react-router';
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, LogOutIcon, TypeIcon, UserIcon } from '../components/icons';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { initials, useDisplayName } from '../lib/user';

// Sprog og Visning virker. Kontoens øvrige knapper og "Vis teksten, mens jeg
// taler" er stadig kun design.

type SectionKey = 'account' | 'display';

const sections: { key: SectionKey; icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { key: 'account', icon: UserIcon },
  { key: 'display', icon: TypeIcon },
];

function Card({ id, children }: { id?: SectionKey; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <section
      id={id}
      aria-labelledby={id && `${id}-title`}
      className="flex scroll-mt-24 flex-col rounded-[20px] border border-base-300 px-4 md:rounded-box md:px-8 md:pb-2"
    >
      {id && (
        <div className="flex flex-col gap-1 pb-5 pt-7">
          <h2 id={`${id}-title`} className="text-2xl font-bold leading-tight">
            {t(`settings.${id}.title`)}
          </h2>
          <p className="sv-muted text-base">{t(`settings.${id}.description`)}</p>
        </div>
      )}
      <div className={id ? undefined : '[&>*:first-child]:border-t-0'}>{children}</div>
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-t border-base-300 py-[18px] md:gap-6 md:py-5">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[17px] font-bold leading-snug">{label}</span>
        <span className="sv-muted text-[15px] leading-snug">{hint}</span>
      </div>
      {children}
    </div>
  );
}

function RowButton({ label }: { label: 'settings.edit' | 'settings.add' | 'settings.change' }) {
  const { t } = useI18n();
  return (
    <button type="button" className="btn h-11 shrink-0 border-base-300 bg-transparent px-5 text-[15px] font-bold">
      {t(label)}
    </button>
  );
}

function Switch({ label, on, onClick }: { label: string; on: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      role="switch"
      aria-checked={on}
      aria-label={label}
      className="flex h-11 w-16 shrink-0 cursor-pointer items-center justify-center"
    >
      {on ? (
        <span className="flex h-8 w-14 items-center justify-end rounded-2xl bg-primary px-1">
          <span className="size-6 rounded-full bg-primary-content" />
        </span>
      ) : (
        <span className="flex h-8 w-14 items-center rounded-2xl border-2 border-primary px-1">
          <span className="size-5 rounded-full bg-primary" />
        </span>
      )}
    </button>
  );
}

function AccountRows({ session }: { session: Session }) {
  const { t } = useI18n();
  const name = useDisplayName(session.user);
  return (
    <>
      <Row label={t('settings.name')} hint={name ?? t('settings.notSet')}>
        <RowButton label="settings.edit" />
      </Row>
      <Row label={t('settings.email')} hint={session.user.email ?? t('settings.notSet')}>
        <RowButton label="settings.edit" />
      </Row>
      <Row label={t('settings.phone')} hint={t('settings.phoneHint')}>
        <RowButton label="settings.add" />
      </Row>
      <Row label={t('settings.password')} hint={t('settings.passwordHint')}>
        <RowButton label="settings.change" />
      </Row>
      <LanguageRow userId={session.user.id} />
    </>
  );
}

// Sproget gemmes i profilen. LocaleSync i layoutet skifter appen, når profilen er gemt.
function LanguageRow({ userId }: { userId: string }) {
  const { t, locale } = useI18n();
  const update = useUpdateLocale(userId);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function choose(next: Locale) {
    if (next === locale) return setOpen(false);
    update.mutate({ locale: next }, { onSuccess: () => setOpen(false) });
  }

  return (
    <Row
      label={t('settings.language')}
      hint={update.isError ? t('settings.languageError') : t(`locale.${locale}`)}
    >
      <div ref={ref} className="relative shrink-0">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="sprogvalg"
          className="btn h-11 border-base-300 bg-transparent px-5 text-[15px] font-bold"
        >
          {t('settings.change')}
        </button>
        {open && (
          <ul
            id="sprogvalg"
            aria-label={t('settings.language')}
            className="absolute right-0 top-full z-20 mt-2 flex w-48 flex-col rounded-box border border-base-300 bg-base-100 p-2 shadow-[0_16px_40px_rgba(69,6,42,0.14),0_2px_6px_rgba(69,6,42,0.06)]"
          >
            {LocaleSchema.options.map((option) => (
              <li key={option}>
                <button
                  type="button"
                  lang={option}
                  onClick={() => choose(option)}
                  disabled={update.isPending}
                  aria-pressed={option === locale}
                  className="flex h-12 w-full cursor-pointer items-center gap-3 rounded-[14px] px-3.5 text-left text-base font-medium hover:bg-base-200 focus-visible:bg-base-200 disabled:cursor-wait"
                >
                  {t(`locale.${option}`)}
                  {option === locale && <CheckIcon className="ml-auto size-5" />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Row>
  );
}

const textSizes = [
  { value: 'normal', label: 'settings.textNormal', size: 'text-[15px]' },
  { value: 'large', label: 'settings.textLarge', size: 'text-[17px]' },
  { value: 'xlarge', label: 'settings.textXl', size: 'text-[17px] md:text-[19px]' },
] as const;

// Tekststørrelse og høj kontrast gemmes i profilen med det samme. DisplaySync
// i layoutet anvender dem på hele appen. "Vis teksten, mens jeg taler" venter.
function DisplayRows({ name, userId }: { name: string; userId: string }) {
  const { t } = useI18n();
  const { data: profile } = useProfile(userId);
  const update = useUpdateDisplay(userId);
  // Mens et valg gemmes, vises det allerede.
  const display = { textSize: 'normal', highContrast: false, ...profile, ...(update.isPending && update.variables) };
  const failed = (field: keyof UpdateDisplay) => update.isError && field in (update.variables ?? {});

  return (
    <>
      <div className="flex flex-col gap-3 border-t border-base-300 py-[18px] md:flex-row md:items-center md:gap-6 md:py-5">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span id={`${name}-label`} className="text-[17px] font-bold leading-snug">
            {t('settings.textSize')}
          </span>
          <span className="sv-muted text-[15px] leading-snug">
            {failed('textSize') ? t('settings.saveError') : t('settings.textSizeHint')}
          </span>
        </div>
        <div
          role="radiogroup"
          aria-labelledby={`${name}-label`}
          className="grid shrink-0 grid-cols-3 rounded-field border border-base-300 p-1 md:flex"
        >
          {textSizes.map(({ value, label, size }) => (
            <label
              key={value}
              className={`relative flex h-11 cursor-pointer items-center justify-center rounded-field font-medium has-checked:bg-primary has-checked:font-bold has-checked:text-primary-content has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary md:h-10 md:px-[18px] ${size}`}
            >
              <input
                type="radio"
                name={name}
                checked={display.textSize === value}
                onChange={() => update.mutate({ textSize: value })}
                className="absolute size-px opacity-0"
              />
              {t(label)}
            </label>
          ))}
        </div>
        <div aria-hidden className="rounded-[14px] bg-base-200 px-4 py-3.5 text-[17px] leading-normal md:hidden">
          {t('settings.textPreview')}
        </div>
      </div>
      <Row label={t('settings.transcript')} hint={t('settings.transcriptHint')}>
        <Switch label={t('settings.transcript')} on />
      </Row>
      <Row
        label={t('settings.contrast')}
        hint={failed('highContrast') ? t('settings.saveError') : t('settings.contrastHint')}
      >
        <Switch
          label={t('settings.contrast')}
          on={display.highContrast}
          onClick={() => update.mutate({ highContrast: !display.highContrast })}
        />
      </Row>
    </>
  );
}

// Desktop og tablet: alle sektioner på én side. Mobil: oversigt med undersider.
export function Settings() {
  const { t } = useI18n();
  const session = useOutletContext<Session>();
  const name = useDisplayName(session.user);
  const textSize = useProfile(session.user.id).data?.textSize ?? 'normal';

  return (
    <>
      <div className="hidden flex-col gap-12 md:flex">
        <div className="flex flex-col gap-1.5">
          <h1 className="sv-display text-[40px] leading-tight lg:text-5xl">{t('settings.title')}</h1>
          <p className="sv-muted text-lg">{t('settings.intro')}</p>
        </div>
        <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start lg:gap-16">
          <nav
            aria-label={t('settings.title')}
            className="sticky top-0 z-10 flex flex-wrap gap-2 bg-base-100 py-3 lg:top-6 lg:flex-col lg:gap-1 lg:py-0"
          >
            {sections.map(({ key, icon: Icon }, index) => (
              <a
                key={key}
                href={`#${key}`}
                aria-current={index === 0 ? 'true' : undefined}
                className="flex h-11 items-center gap-2.5 rounded-field border border-base-300 px-[18px] text-base font-medium aria-[current]:bg-base-200 aria-[current]:font-bold lg:h-12 lg:gap-3.5 lg:rounded-[14px] lg:border-0 lg:px-4"
              >
                <Icon className="size-5" />
                {t(`settings.${key}.title`)}
              </a>
            ))}
          </nav>
          <div className="flex max-w-[880px] flex-col gap-8">
            <Card id="account">
              <AccountRows session={session} />
            </Card>
            <Card id="display">
              <DisplayRows name="tekst" userId={session.user.id} />
            </Card>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-6 md:hidden">
        <h1 className="sv-display text-[34px] leading-tight">{t('settings.title')}</h1>
        <Link to="/settings/account" className="flex items-center gap-3.5 rounded-[20px] bg-base-200 p-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-secondary text-[19px] font-bold text-secondary-content">
            {name ? initials(name) : <UserIcon className="size-7" />}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-lg font-bold leading-snug">{name ?? session.user.email ?? t('account.guest')}</span>
            <span className="sv-muted truncate text-[15px]">{t('settings.account.summary')}</span>
          </span>
          <ChevronRightIcon className="size-5 shrink-0" />
        </Link>
        <nav aria-label={t('settings.app')} className="flex flex-col">
          <span className="sv-eyebrow px-1 pb-1.5 text-xs">{t('settings.app')}</span>
          <div className="flex flex-col rounded-[20px] border border-base-300 px-4">
            <Link to="/settings/display" className="flex min-h-[72px] items-center gap-3.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-base-200">
                <TypeIcon className="size-5" />
              </span>
              <span className="flex flex-1 flex-col">
                <span className="text-[17px] font-bold leading-snug">{t('settings.display.title')}</span>
                <span className="sv-muted text-sm">{t(`settings.display.summary.${textSize}`)}</span>
              </span>
              <ChevronRightIcon className="size-5" />
            </Link>
          </div>
        </nav>
        <button
          type="button"
          onClick={() => supabase.auth.signOut()}
          className="btn h-[52px] border-base-300 bg-transparent text-[17px] font-bold"
        >
          <LogOutIcon className="size-5" />
          {t('logout')}
        </button>
      </div>
    </>
  );
}

// Mobilens underside for én sektion. Fra md og op vises hele indstillingssiden.
export function SettingsDetail({ section }: { section: SectionKey }) {
  const { t } = useI18n();
  const session = useOutletContext<Session>();

  return (
    <>
      <div className="hidden md:block">
        <Settings />
      </div>
      <div className="flex flex-col gap-5 md:hidden">
        <Link to="/settings" className="-ml-1.5 -mt-3 flex h-11 items-center gap-1 self-start text-base font-bold">
          <ChevronLeftIcon className="size-[22px]" />
          {t('settings.title')}
        </Link>
        <div className="flex flex-col gap-1">
          <h1 className="sv-display text-3xl leading-tight">{t(`settings.${section}.title`)}</h1>
          <p className="sv-muted text-base">{t(`settings.${section}.description`)}</p>
        </div>
        <Card>{section === 'account' ? <AccountRows session={session} /> : <DisplayRows name="tekst-m" userId={session.user.id} />}</Card>
        <p role="status" className="sv-muted flex items-center gap-2 self-center text-[15px]">
          <CheckIcon className="size-[18px]" />
          {t('settings.autosave')}
        </p>
      </div>
    </>
  );
}
