import {
  useApproveFacts,
  useBook,
  useBookFacts,
  useBookStory,
  useStartFacts,
  useUpdateFact,
} from '@storvify/api-client';
import { FactKindSchema, type Fact } from '@storvify/shared';
import { useState, type CSSProperties } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { FormError } from '../components/auth-shell';
import { ChevronLeftIcon, PencilIcon } from '../components/icons';
import { useI18n } from '../i18n/i18n';
import { bookOverviewPath } from '../lib/stages';

// Story bible (docs/BOOK_PIPELINE.md, fase 2), designet "Tjek fakta": AI'en
// har læst svarene, og brugeren tjekker navne, steder og årstal, før bogen
// skrives. Fakta, som koden eller Jev ikke kunne finde i svaret, står i et kort
// for sig under "Tjek venligst". Efter godkendelsen er fakta den eneste
// sandhed, bogen må skrives ud fra.
export function Facts() {
  const { id = '' } = useParams();
  const { t } = useI18n();
  const { data: book, isPending, error } = useBook(id);
  const facts = useBookFacts(id);

  if (isPending || facts.isPending) return null;
  if (error || facts.error) return <Navigate to="/" replace />;
  const { status } = facts.data;
  if (status === null || status === 'approved') return <Navigate to={`/books/${id}`} replace />;

  return (
    <div className="min-h-dvh">
      <main className="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 pt-5 sm:px-8 lg:px-12 lg:pt-10">
        <Link
          to={bookOverviewPath(book)}
          className="link link-hover -ml-1 inline-flex items-center gap-1 self-start text-[15px] sv-muted"
        >
          <ChevronLeftIcon className="size-4" />
          {t('book.toOverview')}
        </Link>
        <p className="sv-eyebrow mt-6">{book.title}</p>
        {status === 'extracting' && <Reading id={id} />}
        {status === 'failed' && <Failed id={id} />}
        {status === 'review' && <Review id={id} facts={facts.data.facts} />}
      </main>
    </div>
  );
}

// Hvor kortene starter, og hvor langt de glider ned i bogen. Seks pladser, så
// alle emner i en guidet bog får sin egen; flere går forfra.
const CHIPS = [
  { left: '4%', top: '0px', dx: '150px', dy: '200px' },
  { left: '58%', top: '14px', dx: '-110px', dy: '186px' },
  { left: '14%', top: '50px', dx: '120px', dy: '150px' },
  { left: '52%', top: '64px', dx: '-90px', dy: '136px' },
  { left: '0%', top: '100px', dx: '160px', dy: '100px' },
  { left: '62%', top: '108px', dx: '-120px', dy: '92px' },
];

// Mens AI'en læser: brugerens egne emner glider som kort ind i en bog, der
// skrives. Ingen procent, for vi ved ikke, hvor langt modellen er. Siden
// spørger igen hvert 3. sekund og skifter selv, når fakta er klar.
function Reading({ id }: { id: string }) {
  const { locale } = useI18n();
  const story = useBookStory(id, locale);
  return <ReadingScene topics={story.data?.topics.map((topic) => topic.title) ?? []} />;
}

function ReadingScene({ topics }: { topics: string[] }) {
  const { t } = useI18n();
  return (
    <section className="sv-step-in mt-2 grid flex-1 content-start gap-10 pb-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center lg:gap-16">
      <div className="flex flex-col gap-3">
        <h1 className="sv-display text-[32px] leading-tight lg:text-5xl">{t('facts.reading')}</h1>
        <p className="text-[17px] leading-relaxed sv-muted lg:text-xl">{t('facts.readingLead')}</p>
        <p role="status" className="sr-only">
          {t('facts.reading')}
        </p>
      </div>

      <div
        aria-hidden
        className="relative mx-auto h-[300px] w-full max-w-md lg:h-[340px] lg:max-w-lg"
      >
        {topics.slice(0, 12).map((title, i) => {
          const chip = CHIPS[i % CHIPS.length]!;
          return (
            <span
              key={`${title}-${i}`}
              className="sv-chip absolute z-10 inline-flex h-10 items-center whitespace-nowrap rounded-field border border-base-300 bg-base-200 px-4 text-[15px]"
              style={
                {
                  left: chip.left,
                  top: chip.top,
                  '--dx': chip.dx,
                  '--dy': chip.dy,
                  animationDelay: `${i * 1.6}s`,
                  animationDuration: `${Math.max(topics.length, 4) * 1.6}s`,
                } as CSSProperties
              }
            >
              {title}
            </span>
          );
        })}

        <div className="absolute bottom-0 left-1/2 flex h-[170px] w-[min(340px,100%)] -translate-x-1/2 overflow-hidden rounded-lg border border-base-300 bg-white lg:h-[220px] lg:w-[440px]">
          <div className="flex flex-1 flex-col gap-2.5 border-r border-base-300 px-5 py-6">
            {[100, 84, 100, 60, 100, 72].map((width, i) => (
              <span
                key={i}
                className="h-1.5 rounded-full bg-base-300"
                style={{ width: `${width}%` }}
              />
            ))}
          </div>
          <div className="flex flex-1 flex-col gap-2.5 px-5 py-6">
            {[100, 90, 100, 76, 100, 50].map((width, i) => (
              <span
                key={i}
                className="sv-line h-1.5 rounded-full bg-base-300"
                style={{ width: `${width}%`, animationDelay: `${i * 0.8}s` }}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Failed({ id }: { id: string }) {
  const { t } = useI18n();
  const start = useStartFacts(id);
  return (
    <section className="sv-step-in mt-2 flex max-w-xl flex-col gap-3">
      <h1 className="sv-display text-[32px] leading-tight">{t('facts.failed')}</h1>
      <p className="text-[17px] leading-relaxed sv-muted">{t('facts.failedLead')}</p>
      {start.isError && <FormError>{t('facts.startError')}</FormError>}
      <button
        type="button"
        onClick={() => start.mutate()}
        disabled={start.isPending}
        className="btn btn-primary btn-lg mt-4 w-full text-lg font-medium"
      >
        {t('facts.retry')}
      </button>
    </section>
  );
}

function Review({ id, facts }: { id: string; facts: Fact[] }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const approve = useApproveFacts(id);
  const toCheck = facts.filter((fact) => !fact.supported && !fact.edited);
  // Citater har intet at rette: koden har tjekket, at de står ordret i
  // svarene. De bruges i bogen, men vises kun her, hvis de er markeret.
  const groups = FactKindSchema.options
    .filter((kind) => kind !== 'quote')
    .map((kind) => ({
      kind,
      facts: facts.filter((fact) => fact.kind === kind && !toCheck.includes(fact)),
    }))
    .filter((group) => group.facts.length > 0);

  return (
    <>
      <section className="sv-step-in mt-2 flex flex-1 flex-col">
        <h1 className="sv-display text-[32px] leading-tight lg:text-5xl">{t('facts.title')}</h1>
        <p className="mt-3 max-w-2xl text-[17px] leading-relaxed sv-muted lg:text-xl">
          {t('facts.lead')}
        </p>

        <div
          className={`mt-8 grid gap-8 lg:mt-10 lg:gap-12 ${toCheck.length > 0 ? 'lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start' : ''}`}
        >
          {toCheck.length > 0 && <CheckCard id={id} facts={toCheck} />}
          <div className="grid gap-x-10 gap-y-8 md:grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))]">
            {groups.map((group) => (
              <FactGroup
                key={group.kind}
                id={id}
                title={t(`facts.kind.${group.kind}`)}
                facts={group.facts}
              />
            ))}
          </div>
        </div>
        {toCheck.length === 0 && groups.length === 0 && (
          <p className="mt-8 text-[17px]">{t('facts.empty')}</p>
        )}
      </section>

      <div className="sticky bottom-0 -mx-4 mt-10 flex flex-col gap-3 border-t border-base-300 bg-base-100 px-4 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:px-8 lg:-mx-12 lg:flex-row lg:items-center lg:justify-end lg:gap-6 lg:px-12">
        {approve.isError && <FormError>{t('facts.approveError')}</FormError>}
        <p className="text-center text-[15px] sv-muted lg:order-first lg:mr-auto lg:text-left">
          {t('facts.approveNote')}
        </p>
        <button
          type="button"
          onClick={() => approve.mutate(undefined, { onSuccess: () => navigate(`/books/${id}`) })}
          disabled={approve.isPending}
          className="btn btn-primary btn-lg w-full text-lg font-medium lg:w-auto lg:px-10"
        >
          {approve.isPending && <span className="loading loading-spinner loading-sm" />}
          {t('facts.approve')}
        </button>
      </div>
    </>
  );
}

// Fakta, som vi ikke kunne finde i svarene. Brugeren bekræfter eller retter
// hvert; et bekræftet faktum gemmes uændret og er derefter tjekket.
function CheckCard({ id, facts }: { id: string; facts: Fact[] }) {
  const { t } = useI18n();
  return (
    <section
      aria-labelledby="facts-check"
      className="rounded-3xl border border-base-300 bg-base-200 p-5 sm:p-7 lg:sticky lg:top-10"
    >
      <h2
        id="facts-check"
        className="inline-flex h-7 items-center rounded-full bg-secondary px-3 text-sm font-bold text-secondary-content"
      >
        {t('facts.toCheck')}
      </h2>
      <p className="mt-3 text-[17px] leading-relaxed">{t('facts.toCheckLead')}</p>
      <ul className="mt-2 flex flex-col">
        {facts.map((fact) => (
          <FactItem key={fact.id} id={id} fact={fact} flagged />
        ))}
      </ul>
    </section>
  );
}

function FactGroup({ id, title, facts }: { id: string; title: string; facts: Fact[] }) {
  return (
    <section>
      <h2 className="sv-eyebrow">{title}</h2>
      <ul className="mt-2 flex flex-col">
        {facts.map((fact) => (
          <FactItem key={fact.id} id={id} fact={fact} />
        ))}
      </ul>
    </section>
  );
}

function FactItem({ id, fact, flagged = false }: { id: string; fact: Fact; flagged?: boolean }) {
  const { t } = useI18n();
  const update = useUpdateFact(id);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(fact.value);
  const [detail, setDetail] = useState(fact.detail ?? '');

  function save(input: { value: string; detail: string | null }) {
    update.mutate({ factId: fact.id, input }, { onSuccess: () => setEditing(false) });
  }

  if (editing) {
    return (
      <li className="flex flex-col gap-2 border-b border-base-300 py-3 last:border-b-0">
        <label className="sr-only" htmlFor={`value-${fact.id}`}>
          {t('facts.value')}
        </label>
        <input
          id={`value-${fact.id}`}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className="input w-full text-[17px]"
        />
        <label className="sr-only" htmlFor={`detail-${fact.id}`}>
          {t('facts.detail')}
        </label>
        <input
          id={`detail-${fact.id}`}
          value={detail}
          onChange={(event) => setDetail(event.target.value)}
          placeholder={t('facts.detail')}
          className="input w-full text-[15px]"
        />
        {update.isError && <FormError>{t('facts.saveError')}</FormError>}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => save({ value, detail: detail.trim() || null })}
            disabled={!value.trim() || update.isPending}
            className="btn btn-primary"
          >
            {t('facts.save')}
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            disabled={update.isPending}
            className="btn btn-ghost"
          >
            {t('facts.cancel')}
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className="flex min-h-14 items-center gap-2 border-b border-base-300 py-2 last:border-b-0">
      <div className="flex flex-1 flex-col gap-1">
        <p className="text-[17px] leading-snug">
          <strong className="font-bold">{fact.value}</strong>
          {fact.detail && <span className="sv-muted"> · {fact.detail}</span>}
        </p>
        {flagged && (
          <>
            <p className="text-[15px] leading-snug sv-muted">
              {t('facts.notFound', { quote: fact.quote })}
            </p>
            {update.isError && <FormError>{t('facts.saveError')}</FormError>}
            <button
              type="button"
              onClick={() => save({ value: fact.value, detail: fact.detail })}
              disabled={update.isPending}
              className="btn btn-sm mt-1 h-11 self-start rounded-field border-base-300 bg-base-100 px-5 text-[15px] font-medium"
            >
              {update.isPending && <span className="loading loading-spinner loading-xs" />}
              {t('facts.confirm')}
            </button>
          </>
        )}
      </div>
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label={t('facts.editLabel', { value: fact.value })}
        className="btn btn-ghost btn-circle size-11 shrink-0 self-start"
      >
        <PencilIcon className="size-[18px]" />
      </button>
    </li>
  );
}
