import { useBook, useBookSetup, useCreateBook, useSaveSetupStep } from '@storvify/api-client';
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
import { FormError } from '../components/auth-shell';
import { BookTypePicker } from '../components/book-type-picker';
import { useI18n } from '../i18n/i18n';

// Opsætningen af en ny bog, før storyflowet (routes/story.tsx), i fuld skærm uden header (designet "Storvify -
// Start/StoryFlow"). Arkitekturen står i docs/STORY_FLOW.md. Bogen oprettes,
// når første trin er klaret, og derefter står både bog og trin i URL'en, så
// flowet kan genoptages. Hvert trin gemmer sine svar i book_setup_steps, og
// går man tilbage, vises de gemte svar. Første trin har ingen tilbagepil.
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
  if (book.setupStep === null) return <Navigate to={`/books/${id}/story`} replace />;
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
  const create = useCreateBook();
  const saveStep = useSaveSetupStep(book?.id ?? '');
  const [error, setError] = useState(false);
  const [templateId, setTemplateId] = useState<BookTemplateId>(
    answers?.type?.templateId ??
      BookTemplateIdSchema.safeParse(book?.templateId).data ??
      'life-story',
  );
  const index = SETUP_STEPS.indexOf(step);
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
    <div className="min-h-dvh">
      <main className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-3">
        <div className="flex items-center gap-3">
          {index === 0 || !book ? (
            <span className="-ml-2.5 size-11" aria-hidden />
          ) : (
            <button
              type="button"
              onClick={() =>
                navigate(`/books/${book.id}/setup/${SETUP_STEPS[index - 1]}`, { replace: true })
              }
              aria-label={t('flow.back')}
              className="btn btn-ghost btn-circle -ml-2.5 size-11"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
                className="size-6"
              >
                <path d="m12 19-7-7 7-7" />
                <path d="M19 12H5" />
              </svg>
            </button>
          )}
          <div className="flex flex-1 gap-1.5" aria-hidden>
            {SETUP_STEPS.map((s, i) => (
              <span
                key={s}
                className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i <= index ? 'bg-primary' : 'bg-base-300'}`}
              />
            ))}
          </div>
          <span className="min-w-11 text-right text-sm sv-muted">
            {t('flow.progress', { current: index + 1, total: SETUP_STEPS.length })}
          </span>
        </div>

        <section key={step} className="sv-step-in mt-6 flex flex-1 flex-col">
          <h1 className="sv-display text-[32px] leading-tight">{t(`flow.${step}.title`)}</h1>
          <p className="mt-2 text-[17px] leading-relaxed sv-muted">{t(`flow.${step}.lead`)}</p>
          {step === 'type' && <BookTypePicker value={templateId} onChange={setTemplateId} />}
        </section>

        {/* Knapperne står fast nederst, så man kan scrolle i valgene og stadig gå videre.
            Valgene toner ud bag dem i stedet for at blive skåret af en streg. */}
        <div className="sticky bottom-0 -mx-4 mt-8 flex flex-col gap-4 bg-base-100 px-4 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-10 before:bg-linear-to-t before:from-base-100 before:to-transparent pt-3 pb-[max(2rem,env(safe-area-inset-bottom))]">
          {error && <FormError>{t('flow.error')}</FormError>}
          {step === 'type' && (
            <button
              type="button"
              onClick={() => save({ step, answers: { templateId } })}
              disabled={pending}
              className="btn btn-primary btn-lg w-full text-lg font-medium"
            >
              {t('flow.next')}
            </button>
          )}
          {step === 'voice' && (
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => save({ step, answers: { readAloud: true } })}
                disabled={pending}
                className="btn btn-primary btn-lg w-full text-lg font-medium"
              >
                {t('flow.start')}
              </button>
              <button
                type="button"
                onClick={() => save({ step, answers: { readAloud: false } })}
                disabled={pending}
                className="btn btn-ghost btn-lg w-full text-base font-medium"
              >
                {t('flow.voice.textOnly')}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
