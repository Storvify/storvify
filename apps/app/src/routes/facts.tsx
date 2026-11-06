import {
  useApproveFacts,
  useBook,
  useBookFacts,
  useStartFacts,
  useUpdateFact,
} from '@storvify/api-client';
import { FactKindSchema, type Fact } from '@storvify/shared';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { FormError } from '../components/auth-shell';
import { ChevronLeftIcon } from '../components/icons';
import { useI18n } from '../i18n/i18n';

// Story bible (docs/BOOK_PIPELINE.md, fase 2): AI'en har læst svarene, og
// brugeren tjekker navne, steder og årstal, før bogen skrives. Fakta, hvis
// citat ikke står i svaret, står øverst under "Skal tjekkes". Efter
// godkendelsen er de den eneste sandhed, bogen må skrives ud fra.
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
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 pt-5 sm:px-8">
        <Link
          to="/"
          className="link link-hover -ml-1 inline-flex items-center gap-1 self-start text-[15px] sv-muted"
        >
          <ChevronLeftIcon className="size-4" />
          {t('story.toOverview')}
        </Link>
        <p className="sv-eyebrow mt-6">{book.title}</p>
        {status === 'extracting' && <Reading />}
        {status === 'failed' && <Failed id={id} />}
        {status === 'review' && <Review id={id} facts={facts.data.facts} />}
      </main>
    </div>
  );
}

function Reading() {
  const { t } = useI18n();
  return (
    <section className="sv-step-in mt-2 flex flex-col items-start gap-3">
      <h1 className="sv-display text-[32px] leading-tight">{t('facts.reading')}</h1>
      <p className="text-[17px] leading-relaxed sv-muted">{t('facts.readingLead')}</p>
      <span className="loading loading-dots loading-lg mt-4 text-primary" aria-hidden />
    </section>
  );
}

function Failed({ id }: { id: string }) {
  const { t } = useI18n();
  const start = useStartFacts(id);
  return (
    <section className="sv-step-in mt-2 flex flex-col gap-3">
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
  const groups = FactKindSchema.options
    .map((kind) => ({
      kind,
      facts: facts.filter((fact) => fact.kind === kind && !toCheck.includes(fact)),
    }))
    .filter((group) => group.facts.length > 0);

  return (
    <>
      <section className="sv-step-in mt-2 flex flex-1 flex-col">
        <h1 className="sv-display text-[32px] leading-tight lg:text-5xl">{t('facts.title')}</h1>
        <p className="mt-3 text-[17px] leading-relaxed sv-muted">{t('facts.lead')}</p>

        {toCheck.length > 0 && (
          <FactGroup id={id} title={t('facts.toCheck')} facts={toCheck} flagged />
        )}
        {groups.map((group) => (
          <FactGroup
            key={group.kind}
            id={id}
            title={t(`facts.kind.${group.kind}`)}
            facts={group.facts}
          />
        ))}
        {facts.length === 0 && <p className="mt-8 text-[17px]">{t('facts.empty')}</p>}
      </section>

      <div className="sticky bottom-0 -mx-4 mt-8 flex flex-col gap-3 border-t border-base-300 bg-base-100 px-4 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:-mx-8 sm:px-8">
        {approve.isError && <FormError>{t('facts.approveError')}</FormError>}
        <button
          type="button"
          onClick={() => approve.mutate(undefined, { onSuccess: () => navigate(`/books/${id}`) })}
          disabled={approve.isPending}
          className="btn btn-primary btn-lg w-full text-lg font-medium"
        >
          {approve.isPending && <span className="loading loading-spinner loading-sm" />}
          {t('facts.approve')}
        </button>
        <p className="text-center text-[15px] sv-muted">{t('facts.approveNote')}</p>
      </div>
    </>
  );
}

function FactGroup({
  id,
  title,
  facts,
  flagged = false,
}: {
  id: string;
  title: string;
  facts: Fact[];
  flagged?: boolean;
}) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-bold">{title}</h2>
      <ul
        className={`mt-3 flex flex-col rounded-box border px-4 py-1 ${flagged ? 'border-secondary' : 'border-base-300'}`}
      >
        {facts.map((fact) => (
          <FactItem key={fact.id} id={id} fact={fact} flagged={flagged} />
        ))}
      </ul>
    </section>
  );
}

function FactItem({ id, fact, flagged }: { id: string; fact: Fact; flagged: boolean }) {
  const { t } = useI18n();
  const update = useUpdateFact(id);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(fact.value);
  const [detail, setDetail] = useState(fact.detail ?? '');

  function save() {
    update.mutate(
      { factId: fact.id, input: { value, detail: detail.trim() || null } },
      { onSuccess: () => setEditing(false) },
    );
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
            onClick={save}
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
    <li className="flex items-start gap-3 border-b border-base-300 py-3 last:border-b-0">
      <div className="flex flex-1 flex-col gap-0.5">
        <span className="text-[17px] font-medium leading-snug">{fact.value}</span>
        {fact.detail && <span className="text-[15px] leading-snug sv-muted">{fact.detail}</span>}
        {flagged && (
          <span className="mt-1 text-[15px] leading-snug">
            {t('facts.notFound', { quote: fact.quote })}
          </span>
        )}
      </div>
      <button type="button" onClick={() => setEditing(true)} className="btn btn-ghost btn-sm">
        {t('facts.edit')}
      </button>
    </li>
  );
}
