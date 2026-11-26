import {
  ApiError,
  useBook,
  useBookSetup,
  useBookTopics,
  useBooks,
  useCreateBook,
  useLoadTemplateTopics,
  useSaveSetupStep,
  useTemplateTopics,
} from '@storvify/api-client';
import {
  SETUP_STEPS,
  storyMethod,
  BookTemplateIdSchema,
  SetupStepSchema,
  type Book,
  type BookSetup as BookSetupAnswers,
  type BookTemplateId,
  type BookTopics,
  type SaveSetupStep,
  type SetupStep,
  type TopicMode,
} from '@storvify/shared';
import { useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import type { UseQueryResult } from '@tanstack/react-query';
import { FormError } from '../../components/ui/form-error';
import { BookTypePicker } from '../../components/book/book-type-picker';
import { TopicList } from '../../components/book/topic-list';
import {
  BookContents,
  BookSummary,
  BookSummaryBar,
  HowItWorks,
} from '../../components/book/topic-overview';
import { TopicModePicker } from '../../components/book/topic-mode-picker';
import { inBookOrder } from '../../components/book/topic-order';
import { useI18n } from '../../i18n/i18n';
import { FADE_ABOVE, FlowBackBar, STORY_WIDTH } from '../../components/book/flow';
import { ChevronLeftIcon, ChevronRightIcon } from '../../components/icons';
import { bookPath } from '../../lib/stages';

// Opsætningen af en ny bog, før storyflowet (routes/story.tsx), i fuld skærm uden header (designet "Storvify -
// Start/StoryFlow"). Arkitekturen står i docs/STORY_FLOW.md. Har bogtypen et
// emnekatalog, vælges emnerne bagefter (/books/create/topics?type=). Bogen
// oprettes først, når opsætningen er færdig, så et afbrudt forløb ikke
// efterlader en halv bog; så fortsætter man i storyflowet. Bøger, der blev
// oprettet efter bogtypen af en ældre app, gør opsætningen færdig på
// /books/:id/setup/:step. Opsætningen viser ingen trin; trin og
// fremskridt hører til interviewet. Linket "Til biblioteket"
// vises kun, når der er bøger at gå tilbage til; ellers sender biblioteket
// lige tilbage hertil.
export function BookSetupFlow() {
  const { id, step } = useParams();
  if (!id) return <NewBookSetup step={step} />;
  return <ExistingBookSetup id={id} step={step} />;
}

// Bogtypen står i adressen, til bogen oprettes.
function NewBookSetup({ step }: { step: string | undefined }) {
  const [params] = useSearchParams();
  const templateId = BookTemplateIdSchema.safeParse(params.get('type')).data;
  if (step === undefined) return <SetupScreen step="type" templateId={templateId} />;
  if (step !== 'topics' || !templateId) return <Navigate to="/books/create" replace />;
  return <SetupScreen step="topics" templateId={templateId} />;
}

function ExistingBookSetup({ id, step }: { id: string; step: string | undefined }) {
  const { data: book, isPending, error } = useBook(id);
  const setup = useBookSetup(id);

  if (isPending || setup.isPending) return null;
  if (error || setup.error) return <Navigate to="/" replace />;
  if (book.setupStep === null) return <Navigate to={`/books/${id}`} replace />;
  const current = SetupStepSchema.safeParse(step);
  // Man kan gå tilbage til et klaret trin, men ikke springe frem.
  if (!current.success || SETUP_STEPS.indexOf(current.data) > SETUP_STEPS.indexOf(book.setupStep)) {
    return <Navigate to={`/books/${id}/setup/${book.setupStep}`} replace />;
  }
  return <SetupScreen step={current.data} book={book} answers={setup.data} />;
}

function SetupScreen({
  step,
  book,
  answers,
  templateId,
}: {
  step: SetupStep;
  book?: Book;
  answers?: BookSetupAnswers;
  templateId?: BookTemplateId;
}) {
  const navigate = useNavigate();
  const { locale } = useI18n();
  const create = useCreateBook();
  const saveStep = useSaveSetupStep(book?.id ?? '');
  const loadTopics = useLoadTemplateTopics();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const pending = create.isPending || saveStep.isPending || loading;

  // Når opsætningen er færdig, fortsætter man direkte i storyflowet.
  function goTo(next: Book) {
    const path = next.setupStep ? `setup/${next.setupStep}` : 'story';
    navigate(`${bookPath(next)}/${path}`, { replace: true });
  }

  // En ny bog oprettes med det hele, når sidste trin er klaret. En bog fra
  // en ældre app gemmer hvert trin på bogen.
  function save(input: SaveSetupStep) {
    setError(false);
    const options = { onSuccess: goTo, onError: () => setError(true) };
    if (book) saveStep.mutate(input, options);
    else if (input.step === 'topics' && templateId) {
      create.mutate({ templateId, topics: input.answers }, options);
    } else if (input.step === 'type') chooseType(input.answers.templateId, options);
  }

  // Har bogtypen et emnekatalog, går man videre til emnerne; ellers oprettes
  // bogen nu. Kataloget hentes her, så emnetrinnet åbner uden at vente.
  function chooseType(
    type: BookTemplateId,
    options: { onSuccess: (book: Book) => void; onError: () => void },
  ) {
    if (storyMethod(type) === 'free') return create.mutate({ templateId: type }, options);
    setLoading(true);
    loadTopics(type, locale)
      .then(() => navigate(`/books/create/topics?type=${type}`, { replace: true }))
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 404)
          create.mutate({ templateId: type }, options);
        else setError(true);
      })
      .finally(() => setLoading(false));
  }

  const props = { answers, save, pending, error };
  if (step === 'topics' && book) return <BookTopicsStep {...props} book={book} />;
  if (step === 'topics' && templateId) return <NewTopicsStep {...props} templateId={templateId} />;
  return <TypeStep {...props} book={book} templateId={templateId} />;
}

interface StepProps {
  answers?: BookSetupAnswers;
  save: (input: SaveSetupStep) => void;
  pending: boolean;
  error: boolean;
}

function TypeStep({
  book,
  templateId: chosen,
  answers,
  save,
  pending,
  error,
}: StepProps & { book?: Book; templateId?: BookTemplateId }) {
  const [templateId, setTemplateId] = useState<BookTemplateId>(
    answers?.type?.templateId ??
      BookTemplateIdSchema.safeParse(book?.templateId).data ??
      chosen ??
      'one-chapter',
  );
  const { locale } = useI18n();
  const guided = storyMethod(templateId) === 'guided';
  // Kataloget hentes, mens typen vælges, så knappen ved, om bogen oprettes nu.
  const catalog = useTemplateTopics(templateId, locale, !book && guided);
  const noTopics = catalog.error instanceof ApiError && catalog.error.status === 404;
  return (
    <SetupShell
      step="type"
      error={error}
      action={
        <StartButton
          pending={pending}
          // Bogtyper med emner går videre i opsætningen. De andre begynder
          // historien med det samme, så knappen siger det.
          label={!guided || noTopics ? 'flow.start' : 'flow.next'}
          onClick={() => save({ step: 'type', answers: { templateId } })}
        />
      }
    >
      <BookTypePicker value={templateId} onChange={setTemplateId} />
    </SetupShell>
  );
}

// Trin 2 for bogtyper med et emnekatalog: "Hjælp mig på vej" vælger emnerne ud
// fra alderen og viser dem som bogens indhold, "Jeg vælger selv" viser
// kataloget med det valgte i "Din bog". Begge steder trækkes emnerne på plads,
// og bogen følger den rækkefølge. Alt kan rettes senere.
function BookTopicsStep(props: StepProps & { book: Book }) {
  const { locale } = useI18n();
  const catalog = useBookTopics(props.book.id, locale);
  return <TopicsStep {...props} catalog={catalog} back={`${bookPath(props.book)}/setup/type`} />;
}

function NewTopicsStep(props: StepProps & { templateId: BookTemplateId }) {
  const { locale } = useI18n();
  const catalog = useTemplateTopics(props.templateId, locale);
  return (
    <TopicsStep {...props} catalog={catalog} back={`/books/create?type=${props.templateId}`} />
  );
}

function TopicsStep({
  answers,
  save,
  pending,
  error,
  catalog,
  back,
}: StepProps & { catalog: UseQueryResult<BookTopics>; back: string }) {
  const { t } = useI18n();
  const [mode, setMode] = useState<TopicMode>(answers?.topics?.mode ?? 'suggested');
  const [selected, setSelected] = useState<string[] | null>(null);
  const [order, setOrder] = useState<string[]>([]);
  const tall = useTallScreen();
  const { attach: attachGrid, top: gridTop } = useStartTop();

  if (catalog.isPending) return null;
  if (catalog.error) return <Navigate to="/" replace />;
  const { topics, min, max } = catalog.data;
  const chosen = selected ?? inBookOrder(topics.filter((topic) => topic.selected).map((topic) => topic.key), catalog.data.order);
  const suggested = topics.filter((topic) => topic.suggested);
  const valid = mode === 'suggested' || (chosen.length >= min && chosen.length <= max);
  // Emnerne i bogens rækkefølge. De valgte står allerede i den (også når de
  // er trukket på plads i "Din bog"); forslagene står i den gemte rækkefølge,
  // til brugeren lægger dem om.
  const bookOrder =
    mode === 'suggested'
      ? inBookOrder(inBookOrder(suggested.map((topic) => topic.key), catalog.data.order), order)
      : chosen;

  const picker = <TopicModePicker value={mode} onChange={setMode} />;
  const content =
    mode === 'suggested' ? (
      <BookContents
        topics={topics}
        order={bookOrder}
        onChange={setOrder}
        onCustomize={() => setMode('custom')}
      />
    ) : (
      <TopicList topics={topics} selected={chosen} onChange={setSelected} max={max} />
    );
  const side =
    mode === 'suggested' ? (
      <HowItWorks />
    ) : (
      <BookSummary topics={topics} selected={chosen} min={min} max={max} onChange={setSelected} />
    );
  // Boksen ved siden af starter ud for valget af måde. På en lav skærm rykker
  // "Din bog" op ud for overskriften, så mere af den er i billedet.
  const besideTitle = mode === 'custom' && !tall;

  return (
    <SetupShell
      step="topics"
      error={error}
      back={back}
      aside={besideTitle && side}
      action={
        <>
          {mode === 'custom' && (
            <BookSummaryBar topics={topics} selected={chosen} min={min} max={max} />
          )}
          <div className="flex w-full gap-3 md:justify-between">
            {/* På tablet og desktop står vejen tilbage til bogtypen ved knappen,
                og topbjælken går til biblioteket. På mobil er det topbjælken. */}
            <Link
              to={back}
              className="btn btn-ghost btn-lg -ml-4 hidden shrink-0 px-4 text-lg font-medium md:inline-flex"
            >
              <ChevronLeftIcon className="size-5" />
              {t('flow.back')}
            </Link>
            <div className="min-w-0 flex-1 md:flex-none">
              <StartButton
                pending={pending}
                disabled={!valid}
                onClick={() => save({ step: 'topics', answers: { mode, topics: bookOrder } })}
              />
            </div>
          </div>
        </>
      }
    >
      {besideTitle ? (
        <>
          {picker}
          <div className="mt-8 xl:mt-10">{content}</div>
        </>
      ) : (
        // Boksen flugter øverst med valget af måde og bliver stående dér, når
        // man scroller: den står fast i samme højde, som den starter i.
        <div
          ref={attachGrid}
          className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12 xl:grid-cols-[minmax(0,1fr)_440px] xl:gap-16"
        >
          <div className="min-w-0">
            {picker}
            <div className="mt-8 xl:mt-10">{content}</div>
          </div>
          {/* "Sådan foregår det" vises ikke på mobil, så kolonnen giver ingen tom luft. */}
          <div
            style={{ top: gridTop }}
            className={`lg:sticky lg:block lg:self-start lg:pt-9 ${mode === 'suggested' ? 'hidden' : ''}`}
          >
            {side}
          </div>
        </div>
      )}
    </SetupShell>
  );
}

// Hvor elementet starter fra toppen af siden, før der er scrollet. Bruges som
// sticky top, så en boks bliver stående, hvor den står, i stedet for at glide
// op under topbjælken. Måles igen, når vinduet ændres, når skriften er hentet,
// og når sidens indtoning er færdig, fordi de alle flytter indholdet.
function useStartTop() {
  const [node, attach] = useState<HTMLElement | null>(null);
  const [top, setTop] = useState<number>();
  useLayoutEffect(() => {
    if (!node) return;
    const measure = () => setTop(node.getBoundingClientRect().top + window.scrollY);
    measure();
    void document.fonts.ready.then(measure);
    window.addEventListener('resize', measure);
    window.addEventListener('animationend', measure);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('animationend', measure);
    };
  }, [node]);
  return { attach, top };
}

// Om skærmen er høj nok til, at "Din bog" kan starte ud for valget af måde.
const TALL_SCREEN = '(min-height: 900px)';

function useTallScreen() {
  return useSyncExternalStore(
    (onChange) => {
      const query = matchMedia(TALL_SCREEN);
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    },
    () => matchMedia(TALL_SCREEN).matches,
  );
}

// Samme ramme for alle trin: topbjælke, overskrift og knappen fast nederst.
function SetupShell({
  step,
  error,
  back,
  aside,
  action,
  children,
}: {
  step: SetupStep;
  error: boolean;
  back?: string;
  aside?: ReactNode;
  action: ReactNode;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const { data: books } = useBooks();
  const { attach: attachStart, top: startTop } = useStartTop();

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Samme topbjælke som storyflowet. Den går til biblioteket; på mobil går
          den et trin tilbage, fordi tilbage-knappen ved handlingen først er der
          fra tablet. Uden bøger er der intet bibliotek at gå tilbage til. */}
      {back && (
        <div className="contents md:hidden">
          <FlowBackBar to={back} label={t('flow.back')} width={STORY_WIDTH} />
        </div>
      )}
      <div className={back ? 'hidden md:contents' : 'contents'}>
        {books && books.length > 0 ? (
          <FlowBackBar to="/" label={t('nav.toLibrary')} width={STORY_WIDTH} />
        ) : (
          <div className="h-14 pt-[env(safe-area-inset-top)]" />
        )}
      </div>

      {/* Samme bredde som overblikket og svarene, så siden ikke springer ind. */}
      <main className={`mx-auto flex w-full flex-1 flex-col px-4 sm:px-8 lg:px-12 ${STORY_WIDTH}`}>
        {/* Mindre titel og luft på tablet, så valgene og "Din bog" når op i billedet. */}
        {/* Har trinnet en boks ved siden af, starter den ud for overskriften på
            tablet og desktop, så mere af den er i billedet. */}
        <section
          key={step}
          ref={attachStart}
          className={`sv-step-in mt-6 flex-1 lg:mt-8 xl:mt-14 lg:short:mt-4 xl:short:mt-4 ${aside ? 'grid content-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12 xl:grid-cols-[minmax(0,1fr)_440px] xl:gap-16' : 'flex flex-col'}`}
        >
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="sv-display text-[32px] leading-tight lg:text-[36px] xl:text-[44px] lg:short:text-[32px] xl:short:text-[32px]">
              {t(`flow.${step}.title`)}
            </h1>
            <p className="mt-2 text-[17px] leading-relaxed sv-muted lg:mt-3 xl:text-[19px]">
              {t(`flow.${step}.lead`)}
            </p>
            {children}
          </div>
          {/* Boksen bliver stående i den højde, den starter i, når man scroller. */}
          {aside && (
            <div style={{ top: startTop }} className="lg:sticky lg:self-start">
              {aside}
            </div>
          )}
        </section>

        {/* Knapperne står fast nederst, så man kan scrolle i valgene og stadig gå videre.
            Valgene toner ud bag dem i stedet for at blive skåret af en streg. */}
        <div className={`sticky bottom-0 -mx-4 mt-8 flex flex-col gap-4 bg-base-100 px-4 sm:-mx-8 sm:px-8 lg:mx-0 lg:mt-10 lg:short:mt-6 lg:items-end lg:px-0 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] lg:pb-[max(1.25rem,env(safe-area-inset-bottom))] ${FADE_ABOVE}`}>
          {error && <FormError>{t('flow.error')}</FormError>}
          {action}
        </div>
      </main>
    </div>
  );
}

function StartButton({
  pending,
  disabled = false,
  label = 'flow.start',
  onClick,
}: {
  pending: boolean;
  disabled?: boolean;
  label?: 'flow.start' | 'flow.next';
  onClick: () => void;
}) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending || disabled}
      className="btn btn-primary btn-lg w-full text-lg font-medium lg:w-auto lg:px-10"
    >
      {t(label)}
      <ChevronRightIcon className="hidden size-5 lg:block" />
    </button>
  );
}
