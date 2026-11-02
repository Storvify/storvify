import { useBook, useCompleteSetupStep, useCreateBook } from '@storvify/api-client';
import { SETUP_STEPS, SetupStepSchema, type Book, type SetupStep } from '@storvify/shared';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { FormError } from '../components/auth-shell';
import { useI18n } from '../i18n/i18n';

// Opsætningen af en ny bog, i fuld skærm uden header (designet "Storvify -
// Start/StoryFlow"). Arkitekturen står i docs/STORY_FLOW.md. Bogen oprettes,
// når første trin er klaret, og derefter står både bog og trin i URL'en, så
// flowet kan genoptages. Første trin har ingen tilbagepil. Indholdet i
// trinene kommer senere.
export function StoryFlow() {
  const { id, step } = useParams();
  if (!id) return <SetupScreen step="type" />;
  return <BookSetup id={id} step={step} />;
}

function BookSetup({ id, step }: { id: string; step: string | undefined }) {
  const { data: book, isPending, error } = useBook(id);

  if (isPending) return null;
  if (error || book.setupStep === null) return <Navigate to="/" replace />;
  const current = SetupStepSchema.safeParse(step);
  // Man kan gå tilbage til et klaret trin, men ikke springe frem.
  if (!current.success || SETUP_STEPS.indexOf(current.data) > SETUP_STEPS.indexOf(book.setupStep)) {
    return <Navigate to={`/books/${id}/setup/${book.setupStep}`} replace />;
  }
  return <SetupScreen step={current.data} book={book} />;
}

function SetupScreen({ step, book }: { step: SetupStep; book?: Book }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const create = useCreateBook();
  const complete = useCompleteSetupStep(book?.id ?? '');
  const [error, setError] = useState(false);
  const index = SETUP_STEPS.indexOf(step);
  const last = index === SETUP_STEPS.length - 1;
  const pending = create.isPending || complete.isPending;

  // Når opsætningen er færdig, ender man på overblikket, indtil interviewet findes.
  function goTo(next: Book) {
    navigate(next.setupStep ? `/books/${next.id}/setup/${next.setupStep}` : '/', { replace: true });
  }

  function next() {
    setError(false);
    const options = { onSuccess: goTo, onError: () => setError(true) };
    // Bogtyperne vises ikke endnu, så livshistorien er den eneste skabelon.
    if (!book) create.mutate({ templateId: 'life-story' }, options);
    else complete.mutate({ step }, options);
  }

  return (
    <div className="min-h-dvh">
      <main className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-3 pb-8">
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
        </section>

        <div className="mt-8 flex flex-col gap-4">
          {error && <FormError>{t('flow.error')}</FormError>}
          <button
            type="button"
            onClick={next}
            disabled={pending}
            className="btn btn-primary btn-lg w-full text-lg font-medium"
          >
            {t(last ? 'flow.start' : 'flow.next')}
          </button>
        </div>
      </main>
    </div>
  );
}
