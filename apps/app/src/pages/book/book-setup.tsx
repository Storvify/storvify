import {
  useBook,
  useBookSetup,
  useBooks,
  useCreateBook,
  useSaveSetupStep,
} from '@storvify/api-client';
import {
  SETUP_STEPS,
  BookTemplateIdSchema,
  SetupStepSchema,
  type Book,
  type BookSetup as BookSetupAnswers,
  type BookTemplateId,
  type SaveSetupStep,
  type SetupStep,
} from '@storvify/shared';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { FormError } from '../../components/ui/form-error';
import { BookTypePicker } from '../../components/book/book-type-picker';
import { useI18n } from '../../i18n/i18n';
import { FlowBackBar } from '../../components/book/flow';
import { ChevronRightIcon } from '../../components/icons';

// Opsætningen af en ny bog, før storyflowet (routes/story.tsx), i fuld skærm uden header (designet "Storvify -
// Start/StoryFlow"). Arkitekturen står i docs/STORY_FLOW.md. Bogen oprettes,
// når bogtypen er valgt, og så fortsætter man i storyflowet. Opsætningen viser
// ingen trin; trin og fremskridt hører til interviewet. Linket "Til biblioteket"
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
  const { t } = useI18n();
  const navigate = useNavigate();
  const { data: books } = useBooks();
  const create = useCreateBook();
  const saveStep = useSaveSetupStep(book?.id ?? '');
  const [error, setError] = useState(false);
  const [templateId, setTemplateId] = useState<BookTemplateId>(
    answers?.type?.templateId ??
      BookTemplateIdSchema.safeParse(book?.templateId).data ??
      'one-chapter',
  );
  const pending = create.isPending || saveStep.isPending;

  // Når opsætningen er færdig, fortsætter man direkte i storyflowet.
  function goTo(next: Book) {
    const path = next.setupStep ? `setup/${next.setupStep}` : 'story';
    navigate(`/books/${next.id}/${path}`, { replace: true });
  }

  // Første gang bogtypen gemmes, oprettes bogen. Derefter gemmes hvert trin på bogen.
  function save(input: SaveSetupStep) {
    setError(false);
    const options = { onSuccess: goTo, onError: () => setError(true) };
    if (book) saveStep.mutate(input, options);
    else if (input.step === 'type') create.mutate(input.answers, options);
  }

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Samme topbjælke som storyflowet. Uden bøger er der intet at gå tilbage til. */}
      {books && books.length > 0 ? (
        <FlowBackBar to="/" label={t('nav.toLibrary')} width="max-w-md lg:max-w-5xl" />
      ) : (
        <div className="h-14 pt-[env(safe-area-inset-top)]" />
      )}

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 sm:px-8 lg:max-w-5xl lg:px-12">
        <section key={step} className="sv-step-in mt-6 flex flex-1 flex-col lg:mt-14">
          <h1 className="sv-display text-[32px] leading-tight lg:text-[44px]">
            {t(`flow.${step}.title`)}
          </h1>
          <p className="mt-2 text-[17px] leading-relaxed sv-muted lg:mt-3 lg:text-[19px]">
            {t(`flow.${step}.lead`)}
          </p>
          {step === 'type' && <BookTypePicker value={templateId} onChange={setTemplateId} />}
        </section>

        {/* Knapperne står fast nederst, så man kan scrolle i valgene og stadig gå videre.
            Valgene toner ud bag dem i stedet for at blive skåret af en streg. */}
        <div className="sticky bottom-0 -mx-4 mt-8 flex flex-col gap-4 bg-base-100 px-4 sm:-mx-8 sm:px-8 lg:mx-0 lg:mt-10 lg:items-end lg:px-0 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-10 before:bg-linear-to-t before:from-base-100 before:to-transparent pt-3 pb-[max(2rem,env(safe-area-inset-bottom))]">
          {error && <FormError>{t('flow.error')}</FormError>}
          {step === 'type' && (
            <button
              type="button"
              onClick={() => save({ step, answers: { templateId } })}
              disabled={pending}
              className="btn btn-primary btn-lg w-full text-lg font-medium lg:w-auto lg:px-10"
            >
              {t('flow.start')}
              <ChevronRightIcon className="hidden size-5 lg:block" />
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
