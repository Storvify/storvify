import { useAdminConsents, useChangeConsent, useSocialBookSearch } from '@storvify/api-client';
import { CONSENT_GIVEN_BY_MAX, ConsentScopeSchema, type ConsentScope } from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { Card } from '../components/card';
import { DatePicker } from '../components/date-picker';
import { PlusIcon } from '../components/icons';
import { RowsSkeleton } from '../components/skeleton';
import { SocialHeader } from '../components/social-header';
import { badgeClass, LoadState, MutationError } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';
import { localDay } from '../lib/dates';
import { formatDate } from '../lib/format';
import { Spaced } from '../components/spaced';

// Samtykker: hvilke bøger vi må bruge i opslag og annoncer. Registreres ud fra
// et skriftligt ja; er bogen om et barn, er det forælderens. Formularen åbnes
// med "Registrér samtykke", så listen står øverst.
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
  const [adding, setAdding] = useState(false);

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
          setAdding(false);
        },
      },
    );
  }

  return (
    <div className="space-y-6">
      <SocialHeader
        action={
          !adding && (
            <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
              <PlusIcon className="size-[18px]" />
              {t('consent.new')}
            </button>
          )
        }
      />
      {adding && (
        <Card title={t('consent.new')}>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="consent-book" className="block font-medium">
                {t('consent.book')}
              </label>
              {book ? (
                <div className="flex items-center gap-3">
                  <span className="font-bold">{book.title}</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setBook(null)}
                  >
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
                      {search.data.items.length === 0 && (
                        <li className="sv-muted text-[14px]">{t('consent.noBooks')}</li>
                      )}
                      {search.data.items.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            className="w-full rounded-xl px-3 py-2 text-left hover:bg-base-300/60"
                            onClick={() => setBook(item)}
                          >
                            {item.title}
                            {item.code && (
                              <span className="sv-muted ml-2 text-[13px]">{item.code}</span>
                            )}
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
                  maxLength={CONSENT_GIVEN_BY_MAX}
                  value={givenBy}
                  onChange={(event) => setGivenBy(event.target.value)}
                  className="input w-full"
                />
              </label>
              <div className="space-y-2">
                <label htmlFor="consent-on" className="block font-medium">
                  {t('consent.givenOn')}
                </label>
                <DatePicker
                  id="consent-on"
                  value={givenOn}
                  max={localDay(new Date())}
                  onChange={setGivenOn}
                />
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
                          current.includes(scope)
                            ? current.filter((s) => s !== scope)
                            : [...current, scope],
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
              <MutationError show={create.isError} className="mr-auto" />
              <button type="button" className="btn btn-ghost" onClick={() => setAdding(false)}>
                {t('consent.cancel')}
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={!book || scopes.length === 0 || create.isPending}
              >
                {create.isPending && <span className="loading loading-spinner loading-sm" />}
                {t('consent.register')}
              </button>
            </div>
          </form>
        </Card>
      )}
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
                    <Spaced>
                      {t('consent.line', {
                        name: consent.givenBy,
                        date: formatDate(consent.givenAt, locale),
                      })}
                      {consent.scopes.map((scope) => t(`consent.scope.${scope}`)).join(', ')}
                    </Spaced>
                  </p>
                </div>
                <span
                  className={`${badgeClass} ${consent.revokedAt ? 'bg-base-300' : 'bg-success/20'}`}
                >
                  {consent.revokedAt
                    ? t('consent.revokedOn', {
                        date: formatDate(consent.revokedAt, locale),
                      })
                    : t('consent.active')}
                </span>
                {!consent.revokedAt &&
                  (confirming === consent.id ? (
                    <button
                      type="button"
                      className="btn btn-error btn-sm"
                      disabled={revoke.isPending}
                      onClick={() =>
                        revoke.mutate(consent.id, { onSuccess: () => setConfirming(null) })
                      }
                    >
                      {t('consent.confirmRevoke')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setConfirming(consent.id)}
                    >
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
