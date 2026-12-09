import {
  useApproveFacts,
  useBook,
  useBookFacts,
  useBookStory,
  useRemoveFact,
  useStartFacts,
  useUpdateFact,
} from '@storvify/api-client';
import {
  CHECKED_FACT_KINDS,
  factYear,
  inDoubt,
  isCheckedKind,
  type CheckedFactKind,
  type Fact,
} from '@storvify/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { FactsGuide, factsGuideSeen } from '../../components/book/facts-guide';
import { FormError } from '../../components/ui/form-error';
import { FLOW_BUTTON, FlowFooter, FlowPage } from '../../components/book/flow';
import {
  AlertIcon,
  CalendarIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HelpIcon,
  MapPinIcon,
  PencilIcon,
  SearchIcon,
  TrashIcon,
  UserIcon,
} from '../../components/icons';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n } from '../../i18n/i18n';
import { bookPath } from '../../lib/paths';

// Story bible (docs/BOOK_PIPELINE.md, fase 2), designet "D11 Tjek fakta":
// AI'en har læst svarene, og brugeren tjekker navne, steder og tidspunkter,
// før bogen skrives. Øverst en tidslinje over livet. Det, vi er i tvivl om
// (svarene siger forskellige ting, eller vi fandt det ikke i svarene), tages
// ét ad gangen; resten står samlet ved siden af og kan rettes. Efter
// godkendelsen er fakta den eneste sandhed, bogen må skrives ud fra.
export function Facts() {
  const { id = '' } = useParams();
  const { data: book, isPending, error } = useBook(id);
  const facts = useBookFacts(id);
  const { t } = useI18n();
  // Indtil brugeren selv åbner eller lukker den (guide er null), åbner den af
  // sig selv, hvis den ikke er set på denne enhed.
  const [guide, setGuide] = useState<boolean | null>(null);
  const guideOpen = guide ?? !factsGuideSeen();

  if (isPending || facts.isPending) return <LoadingScreen />;
  if (error || facts.error) return <Navigate to="/" replace />;
  const { status } = facts.data;
  if (status === null || status === 'approved') return <Navigate to={bookPath(id)} replace />;
  // Mens vi læser svarene, står ventetiden i overblikket (som kapitel 1).
  if (status === 'extracting') return <Navigate to={bookPath(id, 'story')} replace />;

  const review = status === 'review';
  return (
    <FlowPage
      book={book}
      title={t('facts.pageTitle')}
      action={
        review && (
          <button
            type="button"
            onClick={() => setGuide(true)}
            aria-label={t('factsGuide.open')}
            title={t('factsGuide.open')}
            className="btn border-0 bg-base-200 hover:bg-base-300 btn-circle -mr-1 sv-muted max-sm:size-10 sm:btn-sm"
          >
            <HelpIcon className="size-5" />
          </button>
        )
      }
    >
      {status === 'failed' && <Failed id={id} />}
      {review && <Review id={id} facts={facts.data.facts} />}
      {/* Første gang åbner guiden af sig selv, så man ved, hvad man skal
          igennem, før man trykker "Det passer". */}
      {review && <FactsGuide open={guideOpen} onClose={() => setGuide(false)} />}
    </FlowPage>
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
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const approve = useApproveFacts(id);
  const story = useBookStory(id, locale);
  const titles = new Map(story.data?.topics.map((topic) => [topic.key, topic.title]) ?? []);

  // Begivenheder og citater bruges i bogen, men tjekkes ikke her.
  const shown = facts.filter((fact) => isCheckedKind(fact.kind));
  const open = shown.filter(inDoubt);
  const settled = shown.filter((fact) => !inDoubt(fact));
  // Alt, der var i tvivl, også det brugeren har afgjort, så tælleren går
  // frem og står rigtigt efter en genindlæsning. Det, brugeren har fjernet
  // ("Det har jeg ikke sagt"), er væk og tæller ikke.
  const total = shown.filter((fact) => !fact.supported || fact.alternatives.length > 0).length;
  const current = open[0];

  return (
    <>
      <section className="sv-step-in mt-2 flex flex-1 flex-col">
        {/* Sidens navn står i headeren, og ?-knappen forklarer siden. */}
        <h1 className="sr-only">{t('facts.pageTitle')}</h1>
        <Timeline facts={shown} />

        <div className="mt-8 grid gap-8 lg:mt-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start lg:gap-10">
          {/* Samme layout altid: alt, vi har forstået, til venstre og tvivlen
              til højre. Uden tvivl står et kort, der siger det, så intet
              flytter sig. På mobil står tvivlen først, fordi den skal afgøres. */}
          <div className="flex flex-col lg:sticky lg:top-24">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-base font-bold">{t('facts.doubtTitle')}</h2>
              {/* Tælleren og stregerne står kun, når der er mere end én ting. */}
              {total > 1 && (
                <span className="flex items-center gap-3">
                  {current && (
                    <span className="text-sm sv-muted">
                      {t('facts.doubtCount', {
                        n: String(total - open.length + 1),
                        total: String(total),
                      })}
                    </span>
                  )}
                  <span className="flex gap-1.5" aria-hidden="true">
                    {Array.from({ length: total }, (_, i) => (
                      <span
                        key={i}
                        className={`h-1.5 w-7 rounded-full ${i < total - open.length + (current ? 1 : 0) ? 'bg-primary' : 'bg-base-300'}`}
                      />
                    ))}
                  </span>
                </span>
              )}
            </div>
            {current ? (
              <DoubtCard key={current.id} id={id} fact={current} titles={titles} />
            ) : (
              <DoneCard none={total === 0} />
            )}
            {open.length > 1 && (
              <ol className="mt-4 flex flex-col gap-2 max-sm:hidden">
                {open.slice(1).map((fact, i) => (
                  <li
                    key={fact.id}
                    className="flex min-h-14 items-center gap-3.5 rounded-2xl border border-dashed border-base-300 px-4 text-base"
                  >
                    <span className="flex size-6.5 shrink-0 items-center justify-center rounded-full border border-base-300 text-[13px] sv-muted">
                      {total - open.length + i + 2}
                    </span>
                    <span className="flex-1">{fact.question ?? fact.value}</span>
                    <span className="text-sm sv-muted">
                      {t(`facts.kind.${fact.kind as CheckedFactKind}`)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <Understood id={id} facts={settled} />
        </div>
      </section>

      <FlowFooter
        note={open.length > 0 ? t('facts.approveNoteDoubts') : t('facts.approveNote')}
        error={approve.isError && <FormError>{t('facts.approveError')}</FormError>}
      >
        <button
          type="button"
          onClick={() => approve.mutate(undefined, { onSuccess: () => navigate(bookPath(id)) })}
          disabled={approve.isPending || open.length > 0}
          className={FLOW_BUTTON}
        >
          {approve.isPending && <span className="loading loading-spinner loading-sm" />}
          {t('facts.approve')}
        </button>
      </FlowFooter>
    </>
  );
}

// Livet i årstal: tidspunkterne med et årstal, sorteret. Hvert punkt har
// årstallet som overskrift, så tidslinjen læses ens, og resten af tidspunktet
// står under. Det, vi er i tvivl om, har en koral prik og et spørgsmålstegn.
// Er der flere år, end der er plads til, ruller den vandret: kanten, der
// fortsætter, toner ud, pilene skubber den, og en egen streg under viser, hvor
// man er, mens man ruller eller holder musen over.
function Timeline({ facts }: { facts: Fact[] }) {
  const { t } = useI18n();
  const list = useRef<HTMLOListElement>(null);
  // Den synlige del af listen som brøk af hele bredden.
  const [view, setView] = useState({ start: 0, size: 1 });
  // Stregen står kun, mens man ruller (og lidt efter) eller holder musen over.
  const [rolling, setRolling] = useState(false);
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const points = facts
    .filter((fact) => fact.kind === 'time')
    .map((fact) => ({ fact, year: factYear(fact.value) }))
    .filter((point): point is { fact: Fact; year: number } => point.year !== null)
    .sort((a, b) => a.year - b.year);

  const measure = useCallback(() => {
    const el = list.current;
    if (!el || el.scrollWidth === 0) return;
    setView({ start: el.scrollLeft / el.scrollWidth, size: el.clientWidth / el.scrollWidth });
  }, []);
  const onScroll = () => {
    measure();
    setRolling(true);
    clearTimeout(idle.current);
    idle.current = setTimeout(() => setRolling(false), 1000);
  };
  useEffect(() => () => clearTimeout(idle.current), []);
  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure, points.length]);

  if (points.length < 2) return null;
  const scrolls = view.size < 0.995;
  const atStart = view.start < 0.005;
  const atEnd = view.start + view.size > 0.995;
  const push = (dir: 1 | -1) =>
    list.current?.scrollBy({ left: dir * list.current.clientWidth * 0.8, behavior: 'smooth' });
  const edge = (on: boolean) => (on ? 'transparent' : '#000');
  const arrow =
    'btn btn-circle btn-sm absolute top-1/2 z-10 -translate-y-1/2 border border-base-300 bg-base-100 shadow-sm hover:bg-base-200';

  return (
    <section
      aria-labelledby="facts-timeline"
      className="group rounded-3xl border border-base-300 px-5 pt-4 pb-4"
    >
      <h2 id="facts-timeline" className="sv-eyebrow mb-3">
        {t('facts.timeline')}
      </h2>
      <div className="relative">
        {scrolls && !atStart && (
          <button
            type="button"
            onClick={() => push(-1)}
            aria-label={t('facts.timelineEarlier')}
            className={`${arrow} left-0`}
          >
            <ChevronLeftIcon className="size-4" />
          </button>
        )}
        <ol
          ref={list}
          onScroll={onScroll}
          className="sv-slides flex overflow-x-auto"
          style={
            scrolls
              ? {
                  maskImage: `linear-gradient(to right, ${edge(!atStart)} 0, #000 3rem, #000 calc(100% - 3rem), ${edge(!atEnd)} 100%)`,
                }
              : undefined
          }
        >
          {points.map(({ fact, year }) => {
            const doubt = inDoubt(fact);
            // Resten af tidspunktet, fx "Sommeren", når det siger mere end årstallet.
            const rest = fact.value.trim() === String(year) ? null : fact.value;
            return (
              <li key={fact.id} className="flex min-w-32 flex-1 shrink-0 flex-col gap-2">
                <span className="flex items-center" aria-hidden="true">
                  <span
                    className={
                      doubt
                        ? 'size-3.5 shrink-0 rounded-full bg-secondary ring-4 ring-secondary/20'
                        : 'size-3 shrink-0 rounded-full bg-primary'
                    }
                  />
                  <span className="h-0.5 flex-1 bg-base-300" />
                </span>
                <span className="pr-3 text-base font-bold tabular-nums">
                  {year}
                  {doubt && '?'}
                </span>
                {(fact.detail || rest) && (
                  <span className="pr-3 text-sm leading-snug sv-muted">
                    {rest && <span className="block">{rest}</span>}
                    {fact.detail && <span className="block">{fact.detail}</span>}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        {scrolls && !atEnd && (
          <button
            type="button"
            onClick={() => push(1)}
            aria-label={t('facts.timelineLater')}
            className={`${arrow} right-0`}
          >
            <ChevronRightIcon className="size-4" />
          </button>
        )}
      </div>
      {scrolls && (
        <div
          aria-hidden="true"
          className={`relative mt-4 h-1 rounded-full bg-base-300 transition-opacity duration-300 group-hover:opacity-50 ${rolling ? 'opacity-50' : 'opacity-0'}`}
        >
          <span
            className="absolute inset-y-0 rounded-full bg-primary/70"
            style={{ left: `${view.start * 100}%`, width: `${view.size * 100}%` }}
          />
        </div>
      )}
    </section>
  );
}

const KIND_ICON = { person: UserIcon, place: MapPinIcon, time: CalendarIcon } as const;

// Ét faktum, vi er i tvivl om. Siger svarene forskellige ting, vælger
// brugeren mellem dem (Jevs bud er valgt på forhånd, når Jev er sikker). Fandt
// vi det ikke i svarene, siger brugeren, om det passer, retter det eller
// fjerner det.
function DoubtCard({ id, fact, titles }: { id: string; fact: Fact; titles: Map<string, string> }) {
  const { t } = useI18n();
  const update = useUpdateFact(id);
  const remove = useRemoveFact(id);
  const conflict = fact.alternatives.length > 0;
  const options = [fact.value, ...fact.alternatives.map((alt) => alt.value)];
  const [choice, setChoice] = useState<string | null>(
    conflict ? (fact.suggested === null ? null : `o${fact.suggested}`) : null,
  );
  const [value, setValue] = useState(conflict ? '' : fact.value);
  const [detail, setDetail] = useState(fact.detail ?? '');
  const quotes = [
    { quote: fact.quote, topicKey: fact.topicKey },
    ...(conflict ? fact.alternatives : []),
  ];
  const Icon = KIND_ICON[fact.kind as CheckedFactKind];
  const pending = update.isPending || remove.isPending;
  const typing = choice === 'other' || choice === 'edit';
  const lead = conflict ? t('facts.doubt.conflictLead') : t('facts.doubt.notFoundLead');

  function save(input: { value: string; detail: string | null }) {
    update.mutate({ factId: fact.id, input });
  }

  function next() {
    if (choice === 'remove') return remove.mutate(fact.id);
    if (choice === 'yes') return save({ value: fact.value, detail: fact.detail });
    if (typing) return save({ value: value.trim(), detail: detail.trim() || null });
    if (choice) save({ value: options[Number(choice.slice(1))]!, detail: fact.detail });
  }

  // De egentlige svar står som store knapper. Det sidste valg ("Et andet
  // tidspunkt", "Det har jeg ikke sagt") står for sig i bunden ved Næste,
  // roligere, fordi det er undtagelsen.
  const choices = conflict
    ? [...options.map((option, i) => ({ key: `o${i}`, label: option }))]
    : [
        { key: 'yes', label: t('facts.doubt.yes') },
        { key: 'edit', label: t('facts.doubt.edit') },
      ];
  const aside = conflict
    ? {
        key: 'other',
        label: t(`facts.doubt.other.${fact.kind as CheckedFactKind}`),
        icon: PencilIcon,
      }
    : { key: 'remove', label: t('facts.doubt.remove'), icon: TrashIcon };
  const radio = (key: string) => (
    <input
      type="radio"
      name={`doubt-${fact.id}`}
      value={key}
      checked={choice === key}
      onChange={() => setChoice(key)}
      className="sr-only"
    />
  );
  const focus =
    'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary';

  return (
    <article className="sv-step-in rounded-3xl border border-base-300 bg-base-200 p-5 sm:p-8">
      {/* Forklaringen står i et tip i kortets højre kant: et udråbstegn, når
          svarene siger forskellige ting, og et spørgsmålstegn, når vi ikke fandt det. */}
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex h-7.5 items-center gap-1.5 rounded-full bg-secondary/20 px-3 text-sm font-bold">
          <Icon className="size-3.5 text-secondary" />
          {conflict
            ? t(`facts.doubt.conflict.${fact.kind as CheckedFactKind}`)
            : t('facts.doubt.notFound')}
        </span>
        <button
          type="button"
          aria-label={lead}
          data-tip={lead}
          className="tooltip tooltip-left -mr-1.5 flex size-8 items-center justify-center rounded-full sv-muted before:w-64 before:max-w-none before:rounded-xl before:px-4 before:py-3 before:text-left before:text-sm before:leading-snug before:whitespace-normal hover:text-base-content focus-visible:text-base-content"
        >
          {conflict ? <AlertIcon className="size-5" /> : <HelpIcon className="size-5" />}
        </button>
      </div>
      <h3 className="mt-3.5 text-[26px] leading-tight font-bold sm:text-[30px]">
        {conflict ? (fact.question ?? fact.value) : fact.value}
        {!conflict && fact.detail && (
          <em className="ml-2 text-[17px] font-normal sv-muted">{fact.detail}</em>
        )}
      </h3>

      <div className={`mt-5 grid gap-3 ${quotes.length > 1 ? 'sm:grid-cols-2' : ''}`}>
        {quotes.map((q, i) => (
          <figure
            key={i}
            className="m-0 flex flex-col gap-2.5 rounded-2xl border border-base-300 bg-base-100 px-4.5 py-4"
          >
            <blockquote className="text-[17px] leading-relaxed">“{q.quote}”</blockquote>
            <figcaption className="text-sm sv-muted">
              {q.topicKey && titles.has(q.topicKey)
                ? t('facts.from', { topic: titles.get(q.topicKey)! })
                : t('facts.fromMemories')}
            </figcaption>
          </figure>
        ))}
      </div>

      <fieldset className="mt-6">
        <legend className="mb-2.5 text-[15px] font-medium">
          {conflict ? t('facts.doubt.pick') : t('facts.doubt.right')}
        </legend>
        <div className="flex flex-wrap gap-2.5">
          {choices.map((option) => (
            <label
              key={option.key}
              className={`flex min-h-14 flex-[1_1_8rem] cursor-pointer items-center justify-center gap-2 rounded-full bg-base-100 px-6 text-lg font-medium whitespace-nowrap transition-colors hover:bg-base-300/60 has-checked:bg-primary has-checked:text-primary-content ${focus}`}
            >
              {radio(option.key)}
              {option.label}
              {choice === option.key && <CheckIcon className="size-4.5" />}
            </label>
          ))}
        </div>
        {conflict && fact.suggested !== null && (
          <p className="mt-2.5 text-[15px] sv-muted">{t('facts.doubt.suggested')}</p>
        )}
      </fieldset>

      {typing && (
        <div className="mt-4 flex flex-col gap-2">
          <label className="text-[15px] font-medium" htmlFor={`value-${fact.id}`}>
            {t(`facts.doubt.write.${fact.kind as CheckedFactKind}`)}
          </label>
          <input
            id={`value-${fact.id}`}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            autoFocus
            className="input w-full text-[17px]"
          />
          {!conflict && (
            <>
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
            </>
          )}
        </div>
      )}

      {(update.isError || remove.isError) && (
        <div className="mt-3">
          <FormError>{t('facts.saveError')}</FormError>
        </div>
      )}

      <div className="mt-12 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {/* Undtagelsen ("Det har jeg ikke sagt", "Et andet tidspunkt") står i
            bunden til venstre for Næste. Den hører til samme valg som
            knapperne over (samme name). */}
        <div className="flex flex-wrap items-center gap-2">
          <label
            className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-[15px] font-medium transition-colors hover:bg-base-100 has-checked:bg-base-100 ${focus}`}
          >
            {radio(aside.key)}
            <aside.icon className="size-4" />
            {aside.label}
            {choice === aside.key && <CheckIcon className="size-4" />}
          </label>
          {conflict && (
            // Ved brugeren det ikke, står begge svar i bogen, så den skriver
            // det åbent i stedet for at gætte.
            <button
              type="button"
              onClick={() =>
                save({ value: options.join(` ${t('facts.or')} `), detail: fact.detail })
              }
              disabled={pending}
              className="btn btn-ghost h-11 px-2 text-[15px] font-medium sv-muted"
            >
              {t('facts.doubt.unknown')}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={next}
          disabled={pending || !choice || (typing && !value.trim())}
          className="btn btn-primary h-12 rounded-full px-6 text-base font-medium"
        >
          {pending && <span className="loading loading-spinner loading-sm" />}
          {t('facts.doubt.next')}
          <ChevronRightIcon className="size-4" />
        </button>
      </div>
    </article>
  );
}

// none: der var intet at være i tvivl om fra starten.
function DoneCard({ none }: { none: boolean }) {
  const { t } = useI18n();
  return (
    <div className="sv-step-in flex flex-col items-start gap-3 rounded-3xl border border-base-300 bg-base-200 p-5 sm:p-8">
      <span className="flex size-11 items-center justify-center rounded-full bg-confirm text-confirm-content">
        <CheckIcon className="size-5" />
      </span>
      <h3 className="text-[26px] leading-tight font-bold">
        {t(none ? 'facts.noneTitle' : 'facts.doneTitle')}
      </h3>
      <p className="text-[17px] leading-relaxed sv-muted">
        {t(none ? 'facts.noneLead' : 'facts.doneLead')}
      </p>
    </div>
  );
}

// Alt det, der ser rigtigt ud, grupperet som navne, steder og tidspunkter,
// med søgning, så man hurtigt kan finde et navn og rette det.
function Understood({ id, facts }: { id: string; facts: Fact[] }) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const groups = CHECKED_FACT_KINDS.map((kind) => ({
    kind,
    facts: facts.filter(
      (fact) =>
        fact.kind === kind &&
        (!needle || `${fact.value} ${fact.detail ?? ''}`.toLowerCase().includes(needle)),
    ),
  })).filter((group) => group.facts.length > 0);

  return (
    <aside
      aria-labelledby="facts-understood"
      className="rounded-3xl border border-base-300 p-5 lg:order-first"
    >
      <h2 id="facts-understood" className="text-lg font-bold">
        {t('facts.understood')}
      </h2>
      <p className="mt-1 text-[15px] sv-muted">
        {t('facts.understoodLead', { count: String(facts.length) })}
      </p>
      <label className="input mt-3.5 flex h-12 w-full items-center gap-2.5">
        <SearchIcon className="size-4.5 shrink-0" />
        <span className="sr-only">{t('facts.search')}</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('facts.searchPlaceholder')}
          className="grow text-base"
        />
      </label>
      {groups.length === 0 && (
        <p className="mt-4 text-[15px] sv-muted">
          {facts.length === 0 ? t('facts.empty') : t('facts.noMatch')}
        </p>
      )}
      {groups.map((group, i) => (
        <FactGroup
          key={group.kind}
          id={id}
          kind={group.kind}
          facts={group.facts}
          open={i === 0 || needle.length > 0}
        />
      ))}
    </aside>
  );
}

const PREVIEW = 5;

function FactGroup({
  id,
  kind,
  facts,
  open,
}: {
  id: string;
  kind: CheckedFactKind;
  facts: Fact[];
  open: boolean;
}) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  const visible = all ? facts : facts.slice(0, PREVIEW);
  return (
    <details open={open} className="group mt-3.5 border-t border-base-300 first-of-type:mt-3.5">
      <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between text-base font-bold [&::-webkit-details-marker]:hidden">
        {t(`facts.kind.${kind}`)}
        <span className="text-sm font-medium sv-muted">{facts.length}</span>
      </summary>
      <ul className="mb-2 flex flex-col">
        {visible.map((fact) => (
          <FactItem key={fact.id} id={id} fact={fact} />
        ))}
      </ul>
      {facts.length > PREVIEW && !all && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="link mb-2 min-h-10 text-[15px] font-medium underline-offset-4"
        >
          {t('facts.showAll', { count: String(facts.length) })}
        </button>
      )}
    </details>
  );
}

function FactItem({ id, fact }: { id: string; fact: Fact }) {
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
      <li className="flex flex-col gap-2 py-3">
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
    <li className="flex min-h-12 items-center gap-2.5 text-[15px] leading-snug">
      <CheckIcon className="size-4 shrink-0 opacity-60" />
      {/* Detaljen står ud for navnet i kursiv, uden en prik imellem. */}
      <p className="flex-1">
        <strong className="font-bold">{fact.value}</strong>
        {fact.detail && <em className="ml-1.5 sv-muted">{fact.detail}</em>}
      </p>
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label={t('facts.editLabel', { value: fact.value })}
        className="btn btn-ghost btn-circle size-10 shrink-0"
      >
        <PencilIcon className="size-4" />
      </button>
    </li>
  );
}
