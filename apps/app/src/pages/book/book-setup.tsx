import {
  useBook,
  useBookSetup,
  useBookTopics,
  useBooks,
  useCreateBook,
  useSaveSetupStep,
} from '@storvify/api-client';
import {
  SETUP_STEPS,
  storyMethod,
  BookTemplateIdSchema,
  SetupStepSchema,
  type Book,
  type BookSetup as BookSetupAnswers,
  type BookTemplateId,
  type SaveSetupStep,
  type SetupStep,
  type TopicMode,
} from '@storvify/shared';
import { useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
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
import { inBookOrder, TopicOrder } from '../../components/book/topic-order';
import { useI18n } from '../../i18n/i18n';
import { FlowBackBar } from '../../components/book/flow';
import { ChevronRightIcon } from '../../components/icons';
import { bookPath } from '../../lib/stages';

// Opsætningen af en ny bog, før storyflowet (routes/story.tsx), i fuld skærm uden header (designet "Storvify -
// Start/StoryFlow"). Arkitekturen står i docs/STORY_FLOW.md. Bogen oprettes,
// når bogtypen er valgt. Har bogtypen et emnekatalog, vælges emnerne bagefter;
// så fortsætter man i storyflowet. Opsætningen viser ingen trin; trin og
// fremskridt hører til interviewet. Linket "Til biblioteket"
// vises kun, når der er bøger at gå tilbage til; ellers sender biblioteket
// lige tilbage hertil.
export function BookSetupFlow() {
  const { id, step } = useParams();
  if (!id) return <SetupScreen step="type" />;
  return <ExistingBookSetup id={id} step={step} />;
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
}: {
  step: SetupStep;
  book?: Book;
  answers?: BookSetupAnswers;
}) {
  const navigate = useNavigate();
  const create = useCreateBook();
  const saveStep = useSaveSetupStep(book?.id ?? '');
  const [error, setError] = useState(false);
  const pending = create.isPending || saveStep.isPending;

  // Når opsætningen er færdig, fortsætter man direkte i storyflowet.
  function goTo(next: Book) {
    const path = next.setupStep ? `setup/${next.setupStep}` : 'story';
    navigate(`${bookPath(next)}/${path}`, { replace: true });
  }

  // Første gang bogtypen gemmes, oprettes bogen. Derefter gemmes hvert trin på bogen.
  function save(input: SaveSetupStep) {
    setError(false);
    const options = { onSuccess: goTo, onError: () => setError(true) };
    if (book) saveStep.mutate(input, options);
    else if (input.step === 'type') create.mutate(input.answers, options);
  }

  if (step === 'topics' && book) {
    return <TopicsStep book={book} answers={answers} save={save} pending={pending} error={error} />;
  }
  return <TypeStep book={book} answers={answers} save={save} pending={pending} error={error} />;
}

interface StepProps {
  book?: Book;
  answers?: BookSetupAnswers;
  save: (input: SaveSetupStep) => void;
  pending: boolean;
  error: boolean;
}

function TypeStep({ book, answers, save, pending, error }: StepProps) {
  const [templateId, setTemplateId] = useState<BookTemplateId>(
    answers?.type?.templateId ??
      BookTemplateIdSchema.safeParse(book?.templateId).data ??
      'one-chapter',
  );
  return (
    <SetupShell
      step="type"
      error={error}
      action={
        <StartButton
          pending={pending}
          // De guidede bogtyper går videre i opsætningen; kun Fortæl frit
          // begynder historien med det samme.
          label={storyMethod(templateId) === 'free' ? 'flow.start' : 'flow.next'}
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
// kataloget med det valgte ved siden af. Bagefter lægger brugeren emnerne i
// den rækkefølge, de vil fortælle dem; bogen følger den. Alt kan rettes senere.
function TopicsStep({ book, answers, save, pending, error }: StepProps & { book: Book }) {
  const { t, locale } = useI18n();
  const catalog = useBookTopics(book.id, locale);
  const [mode, setMode] = useState<TopicMode>(answers?.topics?.mode ?? 'suggested');
  const [selected, setSelected] = useState<string[] | null>(null);
  const [ordering, setOrdering] = useState(false);
  const [order, setOrder] = useState<string[]>([]);

  if (catalog.isPending) return null;
  if (catalog.error) return <Navigate to="/" replace />;
  const { topics, min, max } = catalog.data;
  const chosen = selected ?? inBookOrder(topics.filter((topic) => topic.selected).map((topic) => topic.key), catalog.data.order);
  const suggested = topics.filter((topic) => topic.suggested);
  const valid = mode === 'suggested' || (chosen.length >= min && chosen.length <= max);
  // Emnerne, der skal i rækkefølge: forslagene eller de valgte, i den
  // rækkefølge brugeren sidst lagde dem.
  const keys = mode === 'suggested' ? suggested.map((topic) => topic.key) : chosen;
  const bookOrder = inBookOrder(keys, order.length > 0 ? order : catalog.data.order);

  if (ordering) {
    return (
      <SetupShell
        step="topics"
        heading={{ title: t('flow.order.title'), lead: t('flow.order.lead') }}
        error={error}
        back={`${bookPath(book)}/setup/type`}
        action={
          <div className="flex flex-col-reverse gap-2 lg:flex-row lg:items-center lg:gap-4">
            <button
              type="button"
              onClick={() => setOrdering(false)}
              className="btn btn-ghost btn-lg text-base font-medium"
            >
              {t('flow.order.back')}
            </button>
            <StartButton
              pending={pending}
              onClick={() => save({ step: 'topics', answers: { mode, topics: bookOrder } })}
            />
          </div>
        }
      >
        <div className="mt-8 max-w-2xl lg:mt-10">
          <TopicOrder topics={topics} order={bookOrder} onChange={setOrder} />
        </div>
      </SetupShell>
    );
  }

  return (
    <SetupShell
      step="topics"
      error={error}
      back={`${bookPath(book)}/setup/type`}
      action={
        <>
          {mode === 'custom' && (
            <BookSummaryBar topics={topics} selected={chosen} min={min} max={max} />
          )}
          <StartButton
            pending={pending}
            disabled={!valid}
            label="flow.next"
            onClick={() => setOrdering(true)}
          />
        </>
      }
    >
      <TopicModePicker value={mode} onChange={setMode} />
      <div className="mt-8 grid gap-8 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-12">
        {mode === 'suggested' ? (
          <>
            <BookContents topics={suggested} onCustomize={() => setMode('custom')} />
            <HowItWorks />
          </>
        ) : (
          <>
            <TopicList topics={topics} selected={chosen} onChange={setSelected} max={max} />
            <BookSummary
              topics={topics}
              selected={chosen}
              min={min}
              max={max}
              onChange={setSelected}
            />
          </>
        )}
      </div>
    </SetupShell>
  );
}

// Samme ramme for alle trin: topbjælke, overskrift og knappen fast nederst.
function SetupShell({
  step,
  heading,
  error,
  back,
  action,
  children,
}: {
  step: SetupStep;
  // Et trin med to visninger (emnerne og deres rækkefølge) har sin egen overskrift i den anden.
  heading?: { title: string; lead: string };
  error: boolean;
  back?: string;
  action: ReactNode;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const { data: books } = useBooks();

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Samme topbjælke som storyflowet. Uden bøger er der intet at gå tilbage til. */}
      {back ? (
        <FlowBackBar to={back} label={t('flow.back')} width="max-w-md md:max-w-2xl lg:max-w-5xl" />
      ) : books && books.length > 0 ? (
        <FlowBackBar to="/" label={t('nav.toLibrary')} width="max-w-md md:max-w-2xl lg:max-w-5xl" />
      ) : (
        <div className="h-14 pt-[env(safe-area-inset-top)]" />
      )}

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 sm:px-8 md:max-w-2xl lg:max-w-5xl lg:px-12">
        <section key={heading ? `${step}-2` : step} className="sv-step-in mt-6 flex flex-1 flex-col lg:mt-14">
          <h1 className="sv-display text-[32px] leading-tight lg:text-[44px]">
            {heading?.title ?? t(`flow.${step}.title`)}
          </h1>
          <p className="mt-2 text-[17px] leading-relaxed sv-muted lg:mt-3 lg:text-[19px]">
            {heading?.lead ?? t(`flow.${step}.lead`)}
          </p>
          {children}
        </section>

        {/* Knapperne står fast nederst, så man kan scrolle i valgene og stadig gå videre.
            Valgene toner ud bag dem i stedet for at blive skåret af en streg. */}
        <div className="sticky bottom-0 -mx-4 mt-8 flex flex-col gap-4 bg-base-100 px-4 sm:-mx-8 sm:px-8 lg:mx-0 lg:mt-10 lg:items-end lg:px-0 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-10 before:bg-linear-to-t before:from-base-100 before:to-transparent pt-3 pb-[max(2rem,env(safe-area-inset-bottom))]">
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
