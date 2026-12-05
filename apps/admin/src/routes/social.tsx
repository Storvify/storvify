import { useAdminConsents, useChangeConsent, useSocialBookSearch } from '@storvify/api-client';
import { ConsentScopeSchema, type ConsentScope } from '@storvify/shared';
import { useState, type FormEvent, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router';
import { Card } from '../components/card';
import { DatePicker } from '../components/date-picker';
import { localDay } from '../components/post-editor';
import { RowsSkeleton } from '../components/skeleton';
import { badgeClass, LoadState, PageHeader } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';

const tabClass =
  'inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-[15px] text-base-content/72 transition-colors hover:text-base-content aria-[current=page]:bg-primary/15 aria-[current=page]:font-medium aria-[current=page]:text-base-content';

// Fanerne under Opslag: sti, titel og evt. indledning.
const tabs = [
  { to: '/social', title: 'social.tab.week', lead: 'social.weekLead' },
  { to: '/social/calendar', title: 'social.tab.calendar', lead: null },
  { to: '/social/ideas', title: 'social.tab.ideas', lead: 'social.ideasLead' },
  { to: '/social/campaigns', title: 'social.tab.campaigns', lead: 'social.campaignsLead' },
] as const;

/**
 * Toppen af Opslag: overskriften med evt. en handling til højre, fanerne på
 * deres egen linje og fanens beskrivelse under dem. Fanerne har en fast plads,
 * så de ikke flytter sig, når handlingen eller beskrivelsen skifter.
 */
export function SocialHeader({ action }: { action?: ReactNode }) {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const current = tabs.find((tab) => tab.to === pathname) ?? tabs[0];
  return (
    <header className="space-y-4">
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-4">
        <h1 className="sv-display text-3xl sm:text-[34px]">{t('nav.social')}</h1>
        {action}
      </div>
      <nav
        aria-label={t('social.tabs')}
        className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
      >
        <div className="inline-flex rounded-full border border-base-300 bg-base-200 p-1">
          {tabs.map((tab) => (
            <NavLink key={tab.to} to={tab.to} end className={tabClass}>
              {t(tab.title)}
            </NavLink>
          ))}
        </div>
      </nav>
      {current.lead && <p className="sv-muted max-w-2xl">{t(current.lead)}</p>}
    </header>
  );
}

/** Mandagen i den uge, datoen ligger i, ved midnat lokal tid. */
export function mondayOf(date: Date): Date {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

/** ISO-ugenummer. */
export function weekNumber(monday: Date): number {
  const thursday = new Date(monday);
  thursday.setDate(monday.getDate() + 3);
  const firstThursday = new Date(thursday.getFullYear(), 0, 4);
  return 1 + Math.round((thursday.getTime() - mondayOf(firstThursday).getTime() - 3 * 86_400_000) / (7 * 86_400_000));
}

// Samtykker: hvilke bøger vi må bruge i opslag og annoncer. Registreres ud fra
// et skriftligt ja; er bogen om et barn, er det forælderens.
export function Consents() {
  const { t, locale } = useI18n();
  const list = useAdminConsents();
  const { create, revoke } = useChangeConsent();
  const [q, setQ] = useState('');
  const search = useSocialBookSearch(q);
  const [book, setBook] = useState<{ id: string; title: string } | null>(null);
  const [givenBy, setGivenBy] = useState('');
  const [givenOn, setGivenOn] = useState(() => localDay(new Date()));
  // Hvert brug kræver sit eget ja. Bogens tekst er det mest almindelige.
  const [scopes, setScopes] = useState<ConsentScope[]>(['book']);
  const [confirming, setConfirming] = useState<string | null>(null);
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!book) return;
    create.mutate(
      { bookId: book.id, givenBy: givenBy.trim(), givenOn, scopes },
      {
        onSuccess: () => {
          setBook(null);
          setQ('');
          setGivenBy('');
          setScopes(['book']);
        },
      },
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t('nav.consents')} lead={t('social.consentsLead')} />
      <Card title={t('consent.new')}>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="consent-book" className="block font-medium">
              {t('consent.book')}
            </label>
            {book ? (
              <div className="flex items-center gap-3">
                <span className="font-bold">{book.title}</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBook(null)}>
                  {t('consent.changeBook')}
                </button>
              </div>
            ) : (
              <>
                <input
                  id="consent-book"
                  type="search"
                  value={q}
                  onChange={(event) => setQ(event.target.value)}
                  placeholder={t('consent.searchBook')}
                  className="input w-full"
                />
                {search.data && (
                  <ul className="space-y-1">
                    {search.data.items.length === 0 && <li className="sv-muted text-[14px]">{t('consent.noBooks')}</li>}
                    {search.data.items.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          className="w-full rounded-xl px-3 py-2 text-left hover:bg-base-300/60"
                          onClick={() => setBook(item)}
                        >
                          {item.title}
                          {item.code && <span className="sv-muted ml-2 text-[13px]">{item.code}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-2">
              <span className="block font-medium">{t('consent.givenBy')}</span>
              <input
                required
                maxLength={200}
                value={givenBy}
                onChange={(event) => setGivenBy(event.target.value)}
                className="input w-full"
              />
            </label>
            <div className="space-y-2">
              <label htmlFor="consent-on" className="block font-medium">
                {t('consent.givenOn')}
              </label>
              <DatePicker id="consent-on" value={givenOn} max={localDay(new Date())} onChange={setGivenOn} />
            </div>
          </div>
          <fieldset className="space-y-2">
            <legend className="font-medium">{t('consent.scopes')}</legend>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {ConsentScopeSchema.options.map((scope) => (
                <label key={scope} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm"
                    checked={scopes.includes(scope)}
                    onChange={() =>
                      setScopes((current) =>
                        current.includes(scope) ? current.filter((s) => s !== scope) : [...current, scope],
                      )
                    }
                  />
                  {t(`consent.scope.${scope}`)}
                </label>
              ))}
            </div>
          </fieldset>
          <p className="sv-muted text-[14px]">{t('consent.hint')}</p>
          <div className="flex items-center justify-end gap-3">
            {create.isError && <p className="mr-auto text-[14px] text-error">{t('support.error')}</p>}
            <button type="submit" className="btn btn-primary" disabled={!book || scopes.length === 0 || create.isPending}>
              {create.isPending && <span className="loading loading-spinner loading-sm" />}
              {t('consent.register')}
            </button>
          </div>
        </form>
      </Card>
      <LoadState pending={list.isPending} error={list.error} skeleton={<RowsSkeleton />} />
      {list.data &&
        (list.data.items.length === 0 ? (
          <Card>
            <p className="sv-muted py-6 text-center">{t('consent.empty')}</p>
          </Card>
        ) : (
          <ul className="divide-y divide-base-300 rounded-box border border-base-300 bg-base-200">
            {list.data.items.map((consent) => (
              <li key={consent.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{consent.bookTitle}</p>
                  <p className="sv-muted text-[14px]">
                    {t('consent.line', { name: consent.givenBy, date: dateFormat.format(new Date(consent.givenAt)) })}
                    {' · '}
                    {consent.scopes.map((scope) => t(`consent.scope.${scope}`)).join(', ')}
                  </p>
                </div>
                <span className={`${badgeClass} ${consent.revokedAt ? 'bg-base-300' : 'bg-success/20'}`}>
                  {consent.revokedAt
                    ? t('consent.revokedOn', { date: dateFormat.format(new Date(consent.revokedAt)) })
                    : t('consent.active')}
                </span>
                {!consent.revokedAt &&
                  (confirming === consent.id ? (
                    <button
                      type="button"
                      className="btn btn-error btn-sm"
                      disabled={revoke.isPending}
                      onClick={() => revoke.mutate(consent.id, { onSuccess: () => setConfirming(null) })}
                    >
                      {t('consent.confirmRevoke')}
                    </button>
                  ) : (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(consent.id)}>
                      {t('consent.revoke')}
                    </button>
                  ))}
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}
