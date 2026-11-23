import {
  useApproveFacts,
  useBook,
  useBookFacts,
  useBookStory,
  useStartFacts,
  useUpdateFact,
} from '@storvify/api-client';
import { FactKindSchema, type Fact } from '@storvify/shared';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { FormError } from '../../components/ui/form-error';
import { FLOW_BUTTON, FlowFooter, FlowPage, Waiting } from '../../components/book/flow';
import { PencilIcon } from '../../components/icons';
import { useI18n } from '../../i18n/i18n';

// Story bible (docs/BOOK_PIPELINE.md, fase 2), designet "Tjek fakta": AI'en
// har læst svarene, og brugeren tjekker navne, steder og årstal, før bogen
// skrives. Fakta, som koden eller Jev ikke kunne finde i svaret, står i et kort
// for sig under "Tjek venligst". Efter godkendelsen er fakta den eneste
// sandhed, bogen må skrives ud fra.
export function Facts() {
  const { id = '' } = useParams();
  const { data: book, isPending, error } = useBook(id);
  const facts = useBookFacts(id);

  if (isPending || facts.isPending) return null;
  if (error || facts.error) return <Navigate to="/" replace />;
  const { status } = facts.data;
  if (status === null || status === 'approved') return <Navigate to={`/books/${id}`} replace />;

  return (
    <FlowPage book={book}>
      {status === 'extracting' && <Reading id={id} startedAt={facts.data.startedAt} />}
      {status === 'failed' && <Failed id={id} />}
      {status === 'review' && <Review id={id} facts={facts.data.facts} />}
    </FlowPage>
  );
}

// Mens AI'en læser: bogens egne emner glider ind i bogen. Udtrækket tager
// typisk halvandet minut (Opus, derefter Jevs tjek). Siden spørger igen hvert
// 3. sekund og skifter selv, når fakta er klar.
function Reading({ id, startedAt }: { id: string; startedAt: string | null }) {
  const { t, locale } = useI18n();
  const story = useBookStory(id, locale);
  return (
    <Waiting
      title={t('facts.reading')}
      lead={t('facts.readingLead')}
      chips={story.data?.topics.map((topic) => topic.title) ?? []}
      steps={[
        { label: t('facts.step.read'), from: 0 },
        { label: t('facts.step.check'), from: 65 },
        { label: t('facts.step.ready'), from: 90 },
      ]}
      startedAt={startedAt}
      expectedSeconds={90}
    />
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
          {/* Grupperne står i spalter, der fyldes op efter hinanden, så en lang
              gruppe ikke efterlader et hul ved siden af en kort. */}
          <div
            className={`gap-x-12 md:columns-2 ${toCheck.length > 0 ? '' : 'xl:columns-3'} [&>section]:mb-10 [&>section]:break-inside-avoid`}
          >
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

      <FlowFooter
        note={t('facts.approveNote')}
        error={approve.isError && <FormError>{t('facts.approveError')}</FormError>}
      >
        <button
          type="button"
          onClick={() => approve.mutate(undefined, { onSuccess: () => navigate(`/books/${id}`) })}
          disabled={approve.isPending}
          className={FLOW_BUTTON}
        >
          {approve.isPending && <span className="loading loading-spinner loading-sm" />}
          {t('facts.approve')}
        </button>
      </FlowFooter>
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
      className="rounded-3xl border border-base-300 bg-base-200 p-5 sm:p-7 lg:sticky lg:top-24"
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
              className="btn border-0 bg-base-200 hover:bg-base-300 btn-sm mt-1 h-11 self-start rounded-field px-5 text-[15px] font-medium"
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
