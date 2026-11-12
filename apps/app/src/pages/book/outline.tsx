import {
  useBook,
  useBookOutline,
  useBookStory,
  useChooseOutline,
  useRetryOutline,
} from '@storvify/api-client';
import type { OutlineProposal } from '@storvify/shared';
import { useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { FormError } from '../../components/ui/form-error';
import { FLOW_BUTTON, FlowFooter, FlowPage, Waiting } from '../../components/book/flow';
import { useI18n } from '../../i18n/i18n';

// Disposition (docs/BOOK_PIPELINE.md, fase 3): Opus lægger kapitlerne i den
// rækkefølge, brugeren gav emnerne, og bogen skrives med det samme. Siden viser
// kun ventetiden. Bøger fra før, hvor brugeren valgte mellem 2-3 forslag, kan
// stadig stå og vente på et valg; de får forslagene som kort (Choose).
export function Outline() {
  const { id = '' } = useParams();
  const { data: book, isPending, error } = useBook(id);
  const outline = useBookOutline(id);

  if (isPending || outline.isPending) return null;
  if (error || outline.error) return <Navigate to="/" replace />;
  const { status } = outline.data;
  if (status === null || status === 'chosen') return <Navigate to={`/books/${id}`} replace />;

  return (
    <FlowPage book={book}>
      {status === 'drafting' && <Drafting id={id} startedAt={outline.data.startedAt} />}
      {status === 'failed' && <Failed id={id} />}
      {status === 'choosing' && <Choose id={id} proposals={outline.data.proposals} />}
    </FlowPage>
  );
}

// Mens AI'en lægger kapitlerne: bogens emner glider ind i bogen i brugerens
// rækkefølge. Typisk et minuts tid. Siden spørger igen hvert 3. sekund og
// skifter selv til skrivningen.
function Drafting({ id, startedAt }: { id: string; startedAt: string | null }) {
  const { t, locale } = useI18n();
  const story = useBookStory(id, locale);
  return (
    <Waiting
      title={t('outline.drafting')}
      lead={t('outline.draftingLead')}
      chips={story.data?.topics.map((topic) => topic.title) ?? []}
      steps={[
        { label: t('outline.step.read'), from: 0 },
        { label: t('outline.step.draft'), from: 35 },
        { label: t('outline.step.ready'), from: 90 },
      ]}
      startedAt={startedAt}
      expectedSeconds={60}
    />
  );
}

function Failed({ id }: { id: string }) {
  const { t } = useI18n();
  const retry = useRetryOutline(id);
  return (
    <section className="sv-step-in mt-2 flex max-w-xl flex-col gap-3">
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
  const [summaries, setSummaries] = useState(false);
  const track = useRef<HTMLDivElement>(null);

  // På mobil er det forslag, man har bladret hen til, det valgte.
  function onScroll() {
    const el = track.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const cards = [...el.children] as HTMLElement[];
    const middle = el.scrollLeft + el.clientWidth / 2;
    const nearest = cards.reduce(
      (best, card, i) => {
        const distance = Math.abs(card.offsetLeft + card.offsetWidth / 2 - middle);
        return distance < best.distance ? { i, distance } : best;
      },
      { i: 0, distance: Infinity },
    );
    if (nearest.i !== selected) setSelected(nearest.i);
  }

  // Ruller kun sporet, ikke siden, så overskriften bliver stående.
  function show(index: number) {
    setSelected(index);
    const el = track.current;
    const card = el?.children[index] as HTMLElement | undefined;
    if (!el || !card) return;
    el.scrollTo({
      left: card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2,
      behavior: 'smooth',
    });
  }

  return (
    <>
      <section className="sv-step-in mt-2 flex flex-1 flex-col">
        <h1 className="sv-display text-[32px] leading-tight lg:text-5xl">{t('outline.title')}</h1>
        <p className="mt-3 max-w-2xl text-[17px] leading-relaxed sv-muted lg:text-xl">
          {t('outline.lead')}
        </p>

        <fieldset className="mt-6 min-w-0 lg:mt-10">
          <legend className="sr-only">{t('outline.title')}</legend>
          <div
            ref={track}
            onScroll={onScroll}
            className="sv-slides -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:-mx-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-[repeat(auto-fit,minmax(0,1fr))] lg:items-start lg:gap-6 lg:overflow-visible lg:px-0 lg:pb-0"
          >
            {proposals.map((proposal, index) => {
              const checked = index === selected;
              return (
                <label
                  key={proposal.style}
                  className={`flex w-[86%] shrink-0 cursor-pointer snap-center flex-col rounded-3xl border-2 bg-base-200 p-5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary sm:w-[60%] lg:w-auto lg:p-6 ${checked ? 'border-primary' : 'border-base-300'}`}
                >
                  <input
                    type="radio"
                    name="outline"
                    checked={checked}
                    onChange={() => show(index)}
                    className="sr-only"
                  />
                  <span className="sv-eyebrow">{t(`outline.style.${proposal.style}`)}</span>
                  <span className="mt-1.5 text-xl font-bold leading-snug">{proposal.title}</span>
                  <span className="mt-2 text-[15px] leading-snug sv-muted">
                    {proposal.description}
                  </span>
                  <ol className="mt-4 flex list-decimal flex-col gap-2 pl-5 text-base leading-snug">
                    {proposal.chapters.map((chapter) => (
                      <li key={chapter.title}>
                        <span className="font-medium">{chapter.title}</span>
                        {summaries && (
                          <span className="mt-0.5 block text-[15px] sv-muted">
                            {chapter.summary}
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-1 flex justify-center gap-1 lg:hidden">
          {proposals.map((proposal, index) => (
            <button
              key={proposal.style}
              type="button"
              onClick={() => show(index)}
              aria-label={t('outline.proposal', { current: index + 1, total: proposals.length })}
              aria-current={index === selected}
              className="flex size-11 items-center justify-center"
            >
              <span
                className={`size-2.5 rounded-full ${index === selected ? 'bg-primary' : 'bg-base-300'}`}
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-expanded={summaries}
          onClick={() => setSummaries(!summaries)}
          className="link link-hover min-h-11 self-center px-1 text-[15px] font-medium lg:mt-6 lg:-ml-1 lg:self-start"
        >
          {t(summaries ? 'outline.hideSummaries' : 'outline.showSummaries')}
        </button>
      </section>

      <FlowFooter
        note={t('outline.chooseNote')}
        error={choose.isError && <FormError>{t('outline.error')}</FormError>}
      >
        <button
          type="button"
          onClick={() => choose.mutate(selected, { onSuccess: () => navigate(`/books/${id}`) })}
          disabled={choose.isPending}
          className={FLOW_BUTTON}
        >
          {choose.isPending && <span className="loading loading-spinner loading-sm" />}
          {t('outline.choose')}
        </button>
      </FlowFooter>
    </>
  );
}
