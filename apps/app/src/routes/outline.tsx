import { useBook, useBookOutline, useChooseOutline, useRetryOutline } from '@storvify/api-client';
import type { OutlineProposal } from '@storvify/shared';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { FormError } from '../components/auth-shell';
import { ChevronLeftIcon } from '../components/icons';
import { useI18n } from '../i18n/i18n';
import { bookOverviewPath } from '../lib/stages';

// Disposition (docs/BOOK_PIPELINE.md, fase 3): AI'en foreslår 2-3 måder at
// bygge bogen op på, og brugeren vælger én. Forslagene er kort med navn, én
// sætning om, hvordan bogen bliver at læse, og kapitlerne.
export function Outline() {
  const { id = '' } = useParams();
  const { t } = useI18n();
  const { data: book, isPending, error } = useBook(id);
  const outline = useBookOutline(id);

  if (isPending || outline.isPending) return null;
  if (error || outline.error) return <Navigate to="/" replace />;
  const { status } = outline.data;
  if (status === null || status === 'chosen') return <Navigate to={`/books/${id}`} replace />;

  return (
    <div className="min-h-dvh">
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 pt-5 sm:px-8">
        <Link
          to={bookOverviewPath(book)}
          className="link link-hover -ml-1 inline-flex items-center gap-1 self-start text-[15px] sv-muted"
        >
          <ChevronLeftIcon className="size-4" />
          {t('book.toOverview')}
        </Link>
        <p className="sv-eyebrow mt-6">{book.title}</p>
        {status === 'drafting' && <Drafting />}
        {status === 'failed' && <Failed id={id} />}
        {status === 'choosing' && <Choose id={id} proposals={outline.data.proposals} />}
      </main>
    </div>
  );
}

function Drafting() {
  const { t } = useI18n();
  return (
    <section className="sv-step-in mt-2 flex flex-col items-start gap-3">
      <h1 className="sv-display text-[32px] leading-tight">{t('outline.drafting')}</h1>
      <p className="text-[17px] leading-relaxed sv-muted">{t('outline.draftingLead')}</p>
      <span className="loading loading-dots loading-lg mt-4 text-primary" aria-hidden />
    </section>
  );
}

function Failed({ id }: { id: string }) {
  const { t } = useI18n();
  const retry = useRetryOutline(id);
  return (
    <section className="sv-step-in mt-2 flex flex-col gap-3">
      <h1 className="sv-display text-[32px] leading-tight">{t('outline.failed')}</h1>
      <p className="text-[17px] leading-relaxed sv-muted">{t('outline.failedLead')}</p>
      {retry.isError && <FormError>{t('outline.error')}</FormError>}
      <button
        type="button"
        onClick={() => retry.mutate()}
        disabled={retry.isPending}
        className="btn btn-primary btn-lg mt-4 w-full text-lg font-medium"
      >
        {t('outline.retry')}
      </button>
    </section>
  );
}

function Choose({ id, proposals }: { id: string; proposals: OutlineProposal[] }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const choose = useChooseOutline(id);
  const [selected, setSelected] = useState(0);

  return (
    <>
      <section className="sv-step-in mt-2 flex flex-1 flex-col">
        <h1 className="sv-display text-[32px] leading-tight lg:text-5xl">{t('outline.title')}</h1>
        <p className="mt-3 text-[17px] leading-relaxed sv-muted">{t('outline.lead')}</p>

        <fieldset className="mt-6 flex flex-col gap-3">
          <legend className="sr-only">{t('outline.title')}</legend>
          {proposals.map((proposal, index) => {
            const checked = index === selected;
            return (
              <label
                key={proposal.style}
                className={`flex cursor-pointer flex-col gap-2 rounded-box border-2 bg-base-200 p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${checked ? 'border-primary' : 'border-base-300'}`}
              >
                <input
                  type="radio"
                  name="outline"
                  checked={checked}
                  onChange={() => setSelected(index)}
                  className="sr-only"
                />
                <span className="sv-eyebrow">{t(`outline.style.${proposal.style}`)}</span>
                <span className="text-lg font-bold leading-snug">{proposal.title}</span>
                <span className="text-[15px] leading-snug sv-muted">{proposal.description}</span>
                <ol className="mt-1 flex list-decimal flex-col gap-1.5 pl-5 text-[15px] leading-snug">
                  {proposal.chapters.map((chapter) => (
                    <li key={chapter.title}>
                      <span className="font-medium">{chapter.title}</span>
                      {checked && <span className="block sv-muted">{chapter.summary}</span>}
                    </li>
                  ))}
                </ol>
              </label>
            );
          })}
        </fieldset>
      </section>

      <div className="sticky bottom-0 -mx-4 mt-8 flex flex-col gap-3 border-t border-base-300 bg-base-100 px-4 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:px-8">
        {choose.isError && <FormError>{t('outline.error')}</FormError>}
        <button
          type="button"
          onClick={() => choose.mutate(selected, { onSuccess: () => navigate(`/books/${id}`) })}
          disabled={choose.isPending}
          className="btn btn-primary btn-lg w-full text-lg font-medium"
        >
          {choose.isPending && <span className="loading loading-spinner loading-sm" />}
          {t('outline.choose')}
        </button>
        <p className="text-center text-[15px] sv-muted">{t('outline.chooseNote')}</p>
      </div>
    </>
  );
}
