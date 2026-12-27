import { hasStatus, useReopenAccount } from '@storvify/api-client';
import { accountDeletionDate, type BookCoverColor } from '@storvify/shared';
import { useI18n } from '../../i18n/i18n';
import { LocaleSync } from '../../layout/locale-sync';
import { supabase } from '../../lib/supabase';
import { FormError } from '../ui/form-error';
import { PublicPage } from '../ui/public-page';

// Den eneste side for en lukket konto (docs/DOMAIN.md, "Sletning af konto"),
// uanset adressen. Når den er genåbnet, er closedAt væk fra profilen, og
// RequireProfile viser den side, brugeren var på vej til.
export function ClosedAccount({ userId, closedAt }: { userId: string; closedAt: string }) {
  const { t, locale } = useI18n();
  const reopen = useReopenAccount(userId);
  const date = accountDeletionDate(closedAt).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <PublicPage signedIn>
      <LocaleSync userId={userId} />
      <div className="m-auto flex w-full max-w-md flex-col items-center gap-9 text-center">
        <ClosedBooks />
        <div className="flex flex-col gap-3">
          <h1 className="sv-display text-34 leading-tight sm:text-5xl">{t('closedAccount.title')}</h1>
          <p className="sv-muted text-19">{t('closedAccount.text', { date })}</p>
        </div>
        {reopen.isError && (
          <FormError>{t(hasStatus(reopen.error, 410) ? 'closedAccount.gone' : 'closedAccount.error')}</FormError>
        )}
        <div className="flex w-full flex-col gap-2 sm:max-w-xs">
          <button type="button" disabled={reopen.isPending} onClick={() => reopen.mutate()} className="btn btn-primary btn-lg font-bold">
            {reopen.isPending && <span className="loading loading-spinner loading-sm" />}
            {t(reopen.isPending ? 'closedAccount.reopening' : 'closedAccount.reopen')}
          </button>
          <button type="button" disabled={reopen.isPending} onClick={() => void supabase.auth.signOut()} className="btn btn-ghost btn-lg">
            {t('logout')}
          </button>
        </div>
      </div>
    </PublicPage>
  );
}

// Tre lukkede bøger uden titel: brugerens egne kan ikke hentes, mens kontoen er
// lukket. Samme tegning som i mobilappen.
function ClosedBooks() {
  return (
    <div aria-hidden className="relative flex h-48 w-72 items-center justify-center">
      <Book cover="cream" className="absolute h-[141px] w-[104px] -translate-x-[62px] translate-y-2 -rotate-9" />
      <Book cover="coral" className="absolute h-[141px] w-[104px] translate-x-[62px] translate-y-2 rotate-9" />
      <Book cover="bordeaux" className="relative h-[173px] w-[128px]" />
    </div>
  );
}

function Book({ cover, className }: { cover: BookCoverColor; className: string }) {
  return (
    <div
      className={`sv-cover-${cover} flex items-end justify-between rounded-[5px_12px_12px_5px] border-l-6 p-3.5 shadow-[0_18px_40px_-18px_rgba(69,6,42,0.55)] ${className}`}
    >
      <span className="flex gap-1">
        <span className="size-[5px] rounded-full bg-(--sv-dot-1)" />
        <span className="size-[5px] rounded-full bg-(--sv-dot-2)" />
      </span>
      <img src="/favicon.png" alt="" className="size-4" />
    </div>
  );
}
