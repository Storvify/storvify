import {
  useProfile,
  useSessions,
  useSignOutSession,
  useUpdateAnalyticsConsent,
  useUpdateAvatar,
  useUpdateDisplay,
  useUpdateLocale,
} from '@storvify/api-client';
import { LocaleSchema, type DeviceSession, type Locale, type UpdateDisplay } from '@storvify/shared';
import type { Session, User } from '@supabase/supabase-js';
import { useEffect, useRef, useState, type ComponentType, type ReactNode, type SVGProps } from 'react';
import { Link, useOutletContext } from 'react-router';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ComputerIcon,
  DevicesIcon,
  LogOutIcon,
  PhoneIcon,
  ShieldIcon,
  TabletIcon,
  ThemeIcon,
  TypeIcon,
  UserIcon,
} from '../../components/icons';
import { ChangeNameDialog } from '../../components/account/change-name-dialog';
import { ChangeEmailDialog } from '../../components/auth/change-email-dialog';
import { ChangePasswordDialog } from '../../components/auth/change-password-dialog';
import { Avatar } from '../../components/ui/avatar';
import { squareJpeg } from '../../lib/avatar-image';
import { hasPassword } from '../../lib/current-password';
import { useI18n } from '../../i18n/i18n';
import { supabase } from '../../lib/supabase';
import { useAvatarUrl, useDisplayName } from '../../lib/user';

// Profilbillede, navn, sprog, mail, adgangskode og Visning virker. Kontoens øvrige knapper og "Vis teksten, mens jeg
// taler" er stadig kun design.

type SectionKey = 'account' | 'display' | 'theme' | 'privacy' | 'devices';

const sections: { key: SectionKey; icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { key: 'account', icon: UserIcon },
  { key: 'display', icon: TypeIcon },
  { key: 'theme', icon: ThemeIcon },
  { key: 'privacy', icon: ShieldIcon },
  { key: 'devices', icon: DevicesIcon },
];

function Card({ id, children }: { id?: SectionKey; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <section
      id={id}
      aria-labelledby={id && `${id}-title`}
      className="flex flex-col rounded-[20px] border border-base-300 px-4 md:rounded-box md:px-8 md:pb-2"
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
        <span className="text-17 font-bold leading-snug">{label}</span>
        <span className="sv-muted text-15 leading-snug">{hint}</span>
      </div>
      {children}
    </div>
  );
}

function RowButton({
  label,
  onClick,
  disabled,
}: {
  label: 'settings.edit' | 'settings.add' | 'settings.change';
  onClick?: () => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="btn border-0 bg-base-200 hover:bg-base-300 h-auto min-h-11 shrink-0 px-5 text-15 font-bold">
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
  return (
    <>
      <AvatarRow user={session.user} />
      <NameRow user={session.user} />
      <EmailRow user={session.user} />
      <PasswordRow user={session.user} />
      <LanguageRow userId={session.user.id} />
    </>
  );
}

// Profilbilledet er valgfrit. Appen skærer det til fra midten og sender en lille
// JPEG; api'en gemmer det i den private bucket avatars.
function AvatarRow({ user }: { user: User }) {
  const { t } = useI18n();
  const name = useDisplayName(user);
  const url = useAvatarUrl(user);
  const update = useUpdateAvatar(user.id);
  const input = useRef<HTMLInputElement>(null);
  const [unreadable, setUnreadable] = useState(false);

  async function choose(file: File | undefined) {
    if (!file) return;
    setUnreadable(false);
    let image: Blob;
    try {
      image = await squareJpeg(file);
    } catch {
      setUnreadable(true);
      return;
    }
    update.mutate(image);
  }

  const hint = unreadable
    ? t('settings.avatarUnreadable')
    : update.isError
      ? t('settings.saveError')
      : update.isPending
        ? t('settings.avatarSaving')
        : t('settings.avatarHint');

  return (
    <div className="flex items-center gap-3 border-t border-base-300 py-[18px] md:gap-6 md:py-5">
      <Avatar name={name} url={url} className="size-12 text-17" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-17 font-bold leading-snug">{t('settings.avatar')}</span>
        <span className="sv-muted text-15 leading-snug">{hint}</span>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          void choose(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
        {url && (
          <button
            type="button"
            onClick={() => update.mutate(null)}
            disabled={update.isPending}
            className="btn btn-ghost h-auto min-h-11 px-5 text-15 font-bold"
          >
            {t('settings.avatarRemove')}
          </button>
        )}
        <RowButton label={url ? 'settings.change' : 'settings.add'} onClick={() => input.current?.click()} disabled={update.isPending} />
      </div>
    </div>
  );
}

// Navnet gemmes i profilen og vises med det samme overalt, hvor det står.
function NameRow({ user }: { user: User }) {
  const { t } = useI18n();
  const name = useDisplayName(user);
  const [open, setOpen] = useState(false);
  return (
    <Row label={t('settings.name')} hint={name ?? t('settings.notSet')}>
      <RowButton label="settings.edit" onClick={() => setOpen(true)} />
      {open && <ChangeNameDialog userId={user.id} name={name ?? ''} onClose={() => setOpen(false)} />}
    </Row>
  );
}

// Skift mail med en kode til den nye. Rækken viser den nye mail, når koden passer.
function EmailRow({ user }: { user: User }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <Row label={t('settings.email')} hint={saved ? t('changeEmail.saved', { email: user.email ?? '' }) : (user.email ?? t('settings.notSet'))}>
      <RowButton label="settings.edit" onClick={() => setOpen(true)} />
      {open && <ChangeEmailDialog user={user} onClose={() => setOpen(false)} onSaved={() => setSaved(true)} />}
    </Row>
  );
}

// Skift adgangskode, eller opret en, hvis kontoen kun logger ind med Google eller Apple.
function PasswordRow({ user }: { user: User }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <Row label={t('settings.password')} hint={t(saved ? 'changePassword.saved' : 'settings.passwordHint')}>
      <RowButton label={hasPassword(user) ? 'settings.change' : 'settings.add'} onClick={() => setOpen(true)} />
      {open && <ChangePasswordDialog user={user} onClose={() => setOpen(false)} onSaved={() => setSaved(true)} />}
    </Row>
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
          className="btn border-0 bg-base-200 hover:bg-base-300 h-auto min-h-11 px-5 text-15 font-bold"
        >
          {t('settings.change')}
        </button>
        {open && (
          <ul
            id="sprogvalg"
            aria-label={t('settings.language')}
            className="absolute right-0 top-full z-20 mt-2 flex w-48 flex-col rounded-box border border-base-300 bg-base-100 p-2 shadow-(--sv-shadow-menu)"
          >
            {LocaleSchema.options.map((option) => (
              <li key={option}>
                <button
                  type="button"
                  lang={option}
                  onClick={() => choose(option)}
                  disabled={update.isPending}
                  aria-pressed={option === locale}
                  className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-[14px] px-3.5 text-left text-base font-medium hover:bg-base-200 focus-visible:bg-base-200 disabled:cursor-wait"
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
  { value: 'normal', label: 'settings.textNormal', size: 'text-15' },
  { value: 'large', label: 'settings.textLarge', size: 'text-17' },
  { value: 'xlarge', label: 'settings.textXl', size: 'text-17 md:text-19' },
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
          <span id={`${name}-label`} className="text-17 font-bold leading-snug">
            {t('settings.textSize')}
          </span>
          <span className="sv-muted text-15 leading-snug">
            {failed('textSize') ? t('settings.saveError') : t('settings.textSizeHint')}
          </span>
        </div>
        <div
          role="radiogroup"
          aria-labelledby={`${name}-label`}
          className="flex shrink-0 rounded-field border border-base-300 p-1"
        >
          {textSizes.map(({ value, label, size }) => (
            <label
              key={value}
              className={`relative flex min-h-11 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-field px-2.5 font-medium md:flex-none has-checked:bg-primary has-checked:font-bold has-checked:text-primary-content has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary md:min-h-10 md:px-[18px] ${size}`}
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
        <div aria-hidden className="rounded-[14px] bg-base-200 px-4 py-3.5 text-17 leading-normal md:hidden">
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

const themes = [
  { value: 'system', label: 'settings.themeSystem' },
  { value: 'light', label: 'settings.themeLight' },
  { value: 'dark', label: 'settings.themeDark' },
] as const;

// Et lille billede af appen i temaet. data-theme giver eksemplet temaets egne
// farver, uanset hvilket tema siden står i.
function ThemePreview({ theme }: { theme: 'storvify' | 'storvify-dark' }) {
  return (
    <div data-theme={theme} className="flex h-full flex-col gap-[7%] bg-base-100 p-[9%]">
      <div className="flex items-center gap-[6%]">
        <span className="size-2 rounded-full bg-secondary" />
        <span className="h-1.5 w-1/3 rounded-full bg-base-content/70" />
      </div>
      <div className="flex flex-1 flex-col justify-center gap-[10%] rounded-md bg-base-200 px-[9%]">
        <span className="h-1.5 w-3/4 rounded-full bg-base-content/70" />
        <span className="h-1.5 w-1/2 rounded-full bg-base-content/30" />
      </div>
      <span className="h-2.5 w-1/2 self-end rounded-full bg-primary" />
    </div>
  );
}

// Lys eller mørk gemmes i profilen med det samme og vises straks (DisplaySync).
// System viser begge halvdele, fordi det følger enheden.
function ThemeRows({ name, userId }: { name: string; userId: string }) {
  const { t } = useI18n();
  const { data: profile } = useProfile(userId);
  const update = useUpdateDisplay(userId);
  const theme = profile?.theme ?? 'system';

  return (
    <div className="flex flex-col gap-4 border-t border-base-300 py-[18px] md:py-5">
      <span id={`${name}-theme-label`} className="sv-muted text-15 leading-snug">
        {update.isError ? t('settings.saveError') : t('settings.themeHint')}
      </span>
      <div role="radiogroup" aria-labelledby={`${name}-theme-label`} className="grid grid-cols-3 gap-2 md:gap-4">
        {themes.map(({ value, label }) => (
          <label
            key={value}
            className="relative flex cursor-pointer flex-col gap-2.5 rounded-[18px] p-2 has-checked:bg-base-200 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary md:p-3"
          >
            <input
              type="radio"
              name={`${name}-theme`}
              checked={theme === value}
              onChange={() => update.mutate({ theme: value })}
              className="absolute size-px opacity-0"
            />
            <div aria-hidden className="relative aspect-[4/3] overflow-hidden rounded-[12px] border border-base-300">
              {value === 'system' ? (
                <>
                  <ThemePreview theme="storvify" />
                  <div className="absolute inset-0 [clip-path:polygon(100%_0,100%_100%,0_100%)]">
                    <ThemePreview theme="storvify-dark" />
                  </div>
                </>
              ) : (
                <ThemePreview theme={value === 'dark' ? 'storvify-dark' : 'storvify'} />
              )}
            </div>
            <span
              className={`flex items-center justify-center gap-1.5 text-15 ${theme === value ? 'font-bold' : 'font-medium'}`}
            >
              {theme === value && <CheckIcon className="size-4 shrink-0" />}
              {t(label)}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

// Analyse-samtykket (docs/DOMAIN.md, "Samtykke"). Et nej sletter tidspunktet med det samme.
function PrivacyRows({ userId }: { userId: string }) {
  const { t } = useI18n();
  const { data: profile } = useProfile(userId);
  const update = useUpdateAnalyticsConsent(userId);
  const on = update.isPending ? update.variables.consent : (profile?.analyticsConsent ?? false);

  return (
    <Row label={t('settings.analytics')} hint={update.isError ? t('settings.saveError') : t('settings.analyticsHint')}>
      <Switch label={t('settings.analytics')} on={on} onClick={() => update.mutate({ consent: !on })} />
    </Row>
  );
}

const deviceIcons = { phone: PhoneIcon, tablet: TabletIcon, computer: ComputerIcon };

function deviceName(session: DeviceSession, t: ReturnType<typeof useI18n>['t']): string {
  if (session.browser && session.os) return t('settings.deviceOn', { browser: session.browser, os: session.os });
  return session.browser ?? session.os ?? t('settings.unknownDevice');
}

// "for 5 minutter siden", "for 2 timer siden", "i går".
function since(iso: string, locale: string): string {
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const minutes = Math.round((Date.parse(iso) - Date.now()) / 60_000);
  if (minutes > -60) return format.format(Math.min(minutes, 0), 'minute');
  if (minutes > -24 * 60) return format.format(Math.round(minutes / 60), 'hour');
  return format.format(Math.round(minutes / (24 * 60)), 'day');
}

// Enhederne kommer fra Supabases auth.sessions. Denne enhed står øverst og
// logges ud med Log ud, så den har ingen knap her.
function DevicesRows({ userId }: { userId: string }) {
  const { t, locale } = useI18n();
  const { data: sessions, isError } = useSessions(userId);
  const signOut = useSignOutSession(userId);

  if (isError) return <p className="sv-muted border-t border-base-300 py-5 text-15">{t('settings.devicesError')}</p>;
  if (!sessions) return null;
  const others = sessions.filter((session) => !session.current);

  return (
    <>
      {signOut.isError && (
        <p role="alert" className="border-t border-base-300 py-4 text-15 text-error">
          {t('settings.signOutError')}
        </p>
      )}
      {sessions.map((session) => {
        const Icon = session.kind ? deviceIcons[session.kind] : DevicesIcon;
        const name = deviceName(session, t);
        return (
          <div key={session.id} className="flex items-center gap-3 border-t border-base-300 py-[18px] md:gap-6 md:py-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-base-200">
              <Icon className="size-5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-17 font-bold leading-snug">{name}</span>
              <span className="sv-muted text-15 leading-snug">
                {session.current
                  ? t('settings.thisDevice')
                  : t('settings.lastActive', { when: since(session.lastActiveAt, locale) })}
              </span>
            </div>
            {!session.current && (
              <button
                type="button"
                onClick={() => signOut.mutate(session.id)}
                disabled={signOut.isPending}
                aria-label={t('settings.signOutDevice', { device: name })}
                className="btn border-0 bg-base-200 hover:bg-base-300 h-auto min-h-11 shrink-0 px-5 text-15 font-bold"
              >
                {t('logout')}
              </button>
            )}
          </div>
        );
      })}
      {others.length > 1 && (
        <Row label={t('settings.signOutOthers')} hint={t('settings.signOutOthersHint')}>
          <button
            type="button"
            onClick={() => signOut.mutate(undefined)}
            disabled={signOut.isPending}
            className="btn border-0 bg-base-200 hover:bg-base-300 h-auto min-h-11 shrink-0 px-5 text-15 font-bold"
          >
            {t('logout')}
          </button>
        </Row>
      )}
    </>
  );
}

// DisplayRows får et navn, fordi desktop og mobil står i DOM'en samtidig.
function SectionRows({ section, session, name }: { section: SectionKey; session: Session; name: string }) {
  if (section === 'account') return <AccountRows session={session} />;
  if (section === 'display') return <DisplayRows name={name} userId={session.user.id} />;
  if (section === 'theme') return <ThemeRows name={name} userId={session.user.id} />;
  if (section === 'privacy') return <PrivacyRows userId={session.user.id} />;
  return <DevicesRows userId={session.user.id} />;
}

// Desktop og tablet: menu i siden, der viser én sektion ad gangen (Konto på
// /settings). Mobil: oversigt med undersider.
export function Settings({ section = 'account' }: { section?: SectionKey }) {
  const { t } = useI18n();
  const session = useOutletContext<Session>();
  const name = useDisplayName(session.user);
  const avatarUrl = useAvatarUrl(session.user);
  const profile = useProfile(session.user.id).data;
  const textSize = profile?.textSize ?? 'normal';
  const theme = profile?.theme ?? 'system';
  const analyticsConsent = profile?.analyticsConsent ?? false;

  return (
    <>
      <div className="hidden flex-col gap-12 md:flex">
        <div className="flex flex-col gap-1.5">
          <h1 className="sv-display text-40 leading-tight lg:text-5xl">{t('settings.title')}</h1>
          <p className="sv-muted text-lg">{t('settings.intro')}</p>
        </div>
        <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start lg:gap-16">
          <nav
            aria-label={t('settings.title')}
            className="sticky top-[calc(84px+env(safe-area-inset-top))] z-10 flex flex-wrap gap-2 bg-base-100 py-3 lg:top-[calc(84px+env(safe-area-inset-top)+1.5rem)] md:short:top-[calc(64px+env(safe-area-inset-top))] lg:short:top-[calc(64px+env(safe-area-inset-top)+1.5rem)] lg:flex-col lg:gap-1 lg:py-0"
          >
            {sections.map(({ key, icon: Icon }) => (
              <Link
                key={key}
                to={`/settings/${key}`}
                aria-current={key === section ? 'page' : undefined}
                className="flex min-h-11 items-center gap-2.5 rounded-field border border-base-300 px-[18px] text-base font-medium aria-[current]:bg-base-200 aria-[current]:font-bold lg:min-h-12 lg:gap-3.5 lg:rounded-[14px] lg:border-0 lg:px-4"
              >
                <Icon className="size-5" />
                {t(`settings.${key}.title`)}
              </Link>
            ))}
          </nav>
          <div className="flex max-w-[880px] flex-col gap-8">
            <Card id={section}>
              <SectionRows section={section} session={session} name="tekst" />
            </Card>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-6 md:hidden">
        <h1 className="sv-display text-34 leading-tight">{t('settings.title')}</h1>
        <Link to="/settings/account" className="flex items-center gap-3.5 rounded-[20px] bg-base-200 p-4">
          <Avatar name={name} url={avatarUrl} className="size-14 text-19" iconClassName="size-7" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-lg font-bold leading-snug">{name ?? session.user.email ?? t('account.guest')}</span>
            <span className="sv-muted truncate text-15">{t('settings.account.summary')}</span>
          </span>
          <ChevronRightIcon className="size-5 shrink-0" />
        </Link>
        <Link to="/settings/devices" className="flex min-h-[72px] items-center gap-3.5 rounded-[20px] border border-base-300 px-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-base-200">
            <DevicesIcon className="size-5" />
          </span>
          <span className="flex flex-1 flex-col">
            <span className="text-17 font-bold leading-snug">{t('settings.devices.title')}</span>
            <span className="sv-muted text-sm">{t('settings.devices.summary')}</span>
          </span>
          <ChevronRightIcon className="size-5" />
        </Link>
        <nav aria-label={t('settings.app')} className="flex flex-col">
          <span className="sv-eyebrow px-1 pb-1.5 text-xs">{t('settings.app')}</span>
          <div className="flex flex-col rounded-[20px] border border-base-300 px-4">
            <Link to="/settings/display" className="flex min-h-[72px] items-center gap-3.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-base-200">
                <TypeIcon className="size-5" />
              </span>
              <span className="flex flex-1 flex-col">
                <span className="text-17 font-bold leading-snug">{t('settings.display.title')}</span>
                <span className="sv-muted text-sm">{t(`settings.display.summary.${textSize}`)}</span>
              </span>
              <ChevronRightIcon className="size-5" />
            </Link>
            <Link to="/settings/theme" className="flex min-h-[72px] items-center gap-3.5 border-t border-base-300">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-base-200">
                <ThemeIcon className="size-5" />
              </span>
              <span className="flex flex-1 flex-col">
                <span className="text-17 font-bold leading-snug">{t('settings.theme.title')}</span>
                <span className="sv-muted text-sm">{t(`settings.theme.summary.${theme}`)}</span>
              </span>
              <ChevronRightIcon className="size-5" />
            </Link>
            <Link to="/settings/privacy" className="flex min-h-[72px] items-center gap-3.5 border-t border-base-300">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-base-200">
                <ShieldIcon className="size-5" />
              </span>
              <span className="flex flex-1 flex-col">
                <span className="text-17 font-bold leading-snug">{t('settings.privacy.title')}</span>
                <span className="sv-muted text-sm">
                  {t(analyticsConsent ? 'settings.privacy.summaryOn' : 'settings.privacy.summaryOff')}
                </span>
              </span>
              <ChevronRightIcon className="size-5" />
            </Link>
          </div>
        </nav>
        <button
          type="button"
          onClick={() => supabase.auth.signOut()}
          className="btn border-0 bg-base-200 hover:bg-base-300 h-[52px] text-17 font-bold"
        >
          <LogOutIcon className="size-5" />
          {t('logout')}
        </button>
      </div>
    </>
  );
}

// Mobilens underside for én sektion. Fra md og op vises indstillingssiden med
// sektionen valgt i menuen.
export function SettingsDetail({ section }: { section: SectionKey }) {
  const { t } = useI18n();
  const session = useOutletContext<Session>();

  return (
    <>
      <div className="hidden md:block">
        <Settings section={section} />
      </div>
      <div className="flex flex-col gap-5 md:hidden">
        <Link to="/settings" className="-ml-1.5 -mt-3 flex min-h-11 items-center gap-1 self-start text-base font-bold">
          <ChevronLeftIcon className="size-[22px]" />
          {t('settings.title')}
        </Link>
        <div className="flex flex-col gap-1">
          <h1 className="sv-display text-3xl leading-tight">{t(`settings.${section}.title`)}</h1>
          <p className="sv-muted text-base">{t(`settings.${section}.description`)}</p>
        </div>
        <Card>
          <SectionRows section={section} session={session} name="tekst-m" />
        </Card>
        {section !== 'devices' && (
          <p role="status" className="sv-muted flex items-center gap-2 self-center text-15">
            <CheckIcon className="size-[18px]" />
            {t('settings.autosave')}
          </p>
        )}
      </div>
    </>
  );
}
