import {
  hasStatus,
  useBook,
  useBookSetup,
  useBookTopics,
  useCreateBook,
  useLoadTemplateTopics,
  useSaveSetupStep,
  useTemplateTopics,
} from '@storvify/api-client';
import {
  BookTemplateIdSchema,
  bookPath,
  inBookOrder,
  newBookPath,
  OWN_PERIOD,
  OwnTitleSchema,
  SETUP_STEPS,
  SetupStepSchema,
  storyMethod,
  type Book,
  type BookSetup as BookSetupAnswers,
  type BookTemplateId,
  type BookTopics,
  type SaveSetupStep,
  type SetupStep,
  type TopicMode,
} from '@storvify/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { Redirect, router, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '../../i18n/i18n';
import { Button } from '../ui/button';
import { Header } from '../ui/header';
import { Loading } from '../ui/loading';
import { ErrorToast } from '../ui/toast';
import { BookTypePicker } from './book-type-picker';
import { PeriodPicker } from './period-picker';
import { BookContents, BookSummary, BookSummaryBar, TopicList, TopicModePicker } from './topic-picker';
import { usePageGutter } from '../../lib/tablet';

// Opsætningen af en ny bog, som apps/app (pages/book/book-setup.tsx, docs/STORY_FLOW.md).
// Bogen oprettes først, når opsætningen er færdig, så et afbrudt forløb ikke
// efterlader en halv bog. Har bogtypen et emnekatalog, vælges emnerne bagefter
// (/books/create/topics?type=). Bøger, som en ældre app oprettede efter
// bogtypen, gør opsætningen færdig på /books/:id/setup/:step.

// Bogtypen står i adressen, til bogen oprettes.
export function NewBookSetup({ step, type }: { step: string | undefined; type: string | undefined }) {
  const templateId = BookTemplateIdSchema.safeParse(type).data;
  if (step === undefined) return <SetupScreen step="type" templateId={templateId} />;
  if (step !== 'topics' || !templateId) return <Redirect href={newBookPath() as Href} />;
  return <SetupScreen step="topics" templateId={templateId} />;
}

export function ExistingBookSetup({ id, step }: { id: string; step: string | undefined }) {
  const { t } = useI18n();
  const { data: book, isPending, error } = useBook(id);
  const setup = useBookSetup(id);

  if (isPending || setup.isPending) return <Loading label={t('journey.step.setup')} />;
  if (error || setup.error) return <Redirect href="/" />;
  if (book.setupStep === null) return <Redirect href={bookPath(id) as Href} />;
  const current = SetupStepSchema.safeParse(step);
  // Man kan gå tilbage til et klaret trin, men ikke springe frem.
  if (!current.success || SETUP_STEPS.indexOf(current.data) > SETUP_STEPS.indexOf(book.setupStep)) {
    return <Redirect href={bookPath(id, 'setup', book.setupStep) as Href} />;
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
  const { locale } = useI18n();
  const create = useCreateBook();
  const saveStep = useSaveSetupStep(book?.id ?? '');
  const loadTopics = useLoadTemplateTopics();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const pending = create.isPending || saveStep.isPending || loading;

  // Når opsætningen er færdig, fortsætter man i storyflowet. Er emnerne eller
  // perioden lige valgt, går man direkte til det første interview. Opsætningen
  // erstattes, så tilbage ikke fører ind i den igen.
  function goTo(next: Book, fromTopics: boolean) {
    const done = fromTopics ? 'interview' : 'story';
    router.replace((next.setupStep ? bookPath(next, 'setup', next.setupStep) : bookPath(next, done)) as Href);
  }

  // En ny bog oprettes med det hele, når sidste trin er klaret. En bog fra
  // en ældre app gemmer hvert trin på bogen.
  function save(input: SaveSetupStep) {
    setError(false);
    const options = {
      onSuccess: (next: Book) => goTo(next, input.step === 'topics'),
      onError: () => setError(true),
    };
    if (book) saveStep.mutate(input, options);
    else if (input.step === 'topics' && templateId) create.mutate({ templateId, topics: input.answers }, options);
    else if (input.step === 'type') chooseType(input.answers.templateId, options);
  }

  // Har bogtypen et emnekatalog, går man videre til emnerne; ellers oprettes
  // bogen nu. Kataloget hentes her, så emnetrinnet åbner uden at vente.
  // Emnetrinnet lægges oven på bogtypen, så tilbage-gestussen går dertil.
  function chooseType(type: BookTemplateId, options: { onSuccess: (book: Book) => void; onError: () => void }) {
    if (storyMethod(type) === 'free') return create.mutate({ templateId: type }, options);
    setLoading(true);
    loadTopics(type, locale)
      .then(() => router.push(`${newBookPath('topics')}?type=${type}` as Href))
      .catch((err: unknown) => {
        if (hasStatus(err, 404)) create.mutate({ templateId: type }, options);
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
  const { t, locale } = useI18n();
  const [templateId, setTemplateId] = useState<BookTemplateId>(
    answers?.type?.templateId ?? BookTemplateIdSchema.safeParse(book?.templateId).data ?? chosen ?? 'one-chapter',
  );
  const guided = storyMethod(templateId) === 'guided';
  // Kataloget hentes, mens typen vælges, så knappen ved, om bogen oprettes nu.
  const catalog = useTemplateTopics(templateId, locale, !book && guided);
  const noTopics = hasStatus(catalog.error, 404);
  return (
    <SetupShell
      title={t('flow.type.title')}
      backLabel={t('nav.toLibrary')}
      error={error}
      action={
        <Button
          // Bogtyper med emner går videre i opsætningen. De andre begynder
          // historien med det samme, så knappen siger det.
          label={t(!guided || noTopics ? 'flow.start' : 'flow.next')}
          loading={pending}
          onPress={() => save({ step: 'type', answers: { templateId } })}
        />
      }
    >
      <BookTypePicker value={templateId} onChange={setTemplateId} />
    </SetupShell>
  );
}

function BookTopicsStep(props: StepProps & { book: Book }) {
  const { locale } = useI18n();
  const catalog = useBookTopics(props.book.id, locale);
  return <TopicsStep {...props} catalog={catalog} templateId={props.book.templateId} />;
}

function NewTopicsStep(props: StepProps & { templateId: BookTemplateId }) {
  const { locale } = useI18n();
  const catalog = useTemplateTopics(props.templateId, locale);
  return <TopicsStep {...props} catalog={catalog} templateId={props.templateId} />;
}

// Trin 2 for bogtyper med et emnekatalog. "Jeg vælger selv" er valgt på
// forhånd uden emner, og et "Ny"-mærke viser, at vi også kan hjælpe.
function TopicsStep({
  answers,
  save,
  pending,
  error,
  catalog,
  templateId,
}: StepProps & {
  catalog: UseQueryResult<BookTopics>;
  // Bogtypen; kun periodevalget bruger den.
  templateId: string;
}) {
  const { t } = useI18n();
  const [mode, setMode] = useState<TopicMode>(answers?.topics?.mode ?? 'custom');
  const [selected, setSelected] = useState<string[] | null>(null);
  const [order, setOrder] = useState<string[]>([]);

  if (catalog.isPending) return <Loading label={t('flow.topics.title')} />;
  if (catalog.error) return <Redirect href="/" />;
  if (catalog.data.kind === 'period') {
    return <PeriodStep save={save} pending={pending} error={error} catalog={catalog.data} templateId={templateId} />;
  }
  const { topics, min, max } = catalog.data;
  // Uden gemte emner starter "Jeg vælger selv" tomt.
  const chosen =
    selected ??
    (answers?.topics
      ? inBookOrder(topics.filter((topic) => topic.selected).map((topic) => topic.key), catalog.data.order)
      : []);
  const suggested = topics.filter((topic) => topic.suggested);
  const valid = mode === 'suggested' || (chosen.length >= min && chosen.length <= max);
  // Forslagene står i den gemte rækkefølge, til brugeren lægger dem om.
  const bookOrder =
    mode === 'suggested'
      ? inBookOrder(inBookOrder(suggested.map((topic) => topic.key), catalog.data.order), order)
      : chosen;

  return (
    <SetupShell
      title={t('flow.topics.title')}
      backLabel={t('flow.back')}
      error={error}
      action={
        <>
          {mode === 'custom' ? <BookSummaryBar topics={topics} selected={chosen} min={min} max={max} /> : null}
          <Button
            label={t('flow.start')}
            loading={pending}
            disabled={!valid}
            onPress={() => save({ step: 'topics', answers: { mode, topics: bookOrder } })}
          />
        </>
      }
    >
      <TopicModePicker value={mode} onChange={setMode} hint={mode === 'custom' && chosen.length === 0} />
      <View className="mt-8 gap-8">
        {mode === 'suggested' ? (
          <BookContents
            topics={topics}
            order={bookOrder}
            onChange={setOrder}
            // "Tilpas emnerne selv" tager forslagene med, så man retter i dem.
            onCustomize={() => {
              setSelected(bookOrder);
              setMode('custom');
            }}
          />
        ) : (
          <>
            <TopicList topics={topics} selected={chosen} onChange={setSelected} max={max} />
            <BookSummary topics={topics} selected={chosen} min={min} max={max} onChange={setSelected} />
          </>
        )}
      </View>
    </SetupShell>
  );
}

// Emnetrinnet, når bogen handler om én periode: én periode, eller ens egen
// med et navn. Api'en lægger de faste kapitler efter perioden.
function PeriodStep({
  save,
  pending,
  error,
  catalog,
  templateId,
}: Omit<StepProps, 'answers'> & { catalog: BookTopics; templateId: string }) {
  const { t } = useI18n();
  const [period, setPeriod] = useState<string | null>(catalog.order[0] ?? (catalog.ownTitle ? OWN_PERIOD : null));
  const [name, setName] = useState(catalog.ownTitle ?? '');
  const own = period === OWN_PERIOD;
  const valid = period !== null && (!own || OwnTitleSchema.safeParse(name).success);

  return (
    <SetupShell
      title={t('flow.period.title')}
      backLabel={t('flow.back')}
      error={error}
      action={
        <Button
          label={t('flow.start')}
          loading={pending}
          disabled={!valid}
          onPress={() =>
            period &&
            save({
              step: 'topics',
              answers: { mode: 'custom', topics: [period], ownTitle: own ? name.trim() : undefined },
            })
          }
        />
      }
    >
      <PeriodPicker
        periods={catalog.topics}
        fixed={catalog.fixed}
        value={period}
        name={name}
        onChange={setPeriod}
        onName={setName}
        templateId={templateId}
      />
    </SetupShell>
  );
}

// Samme ramme for alle trin: titlen i toppen, valgene i midten og knappen
// fast nederst, så man kan scrolle i valgene og stadig gå videre.
function SetupShell({
  title,
  backLabel,
  error,
  action,
  children,
}: {
  title: string;
  backLabel: string;
  error: boolean;
  action: ReactNode;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const gutter = usePageGutter();
  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-base-100">
      <Header title={title} backLabel={backLabel} />
      <ScrollView className="flex-1" contentContainerClassName="px-4 pb-8 pt-4" contentContainerStyle={gutter} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      <View style={{ paddingBottom: Math.max(insets.bottom, 16), ...gutter }} className="gap-4 bg-base-100 px-4 pt-3">
        {error ? <ErrorToast message={t('flow.error')} /> : null}
        {action}
      </View>
    </KeyboardAvoidingView>
  );
}
