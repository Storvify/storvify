import { Navigate, useNavigate, useParams } from 'react-router';
import { useI18n } from '../i18n/i18n';

// Trinene før interviewet, i fuld skærm uden header (designet "Storvify -
// Start/StoryFlow"). Trinnet står i URL'en, så telefonens tilbage-knap går et
// trin tilbage. Første trin har ingen tilbagepil. Navn og fødselsdag ligger
// før flowet på /onboarding. Indholdet i trinene kommer senere.
const STEPS = ['type', 'voice'] as const;
type Step = (typeof STEPS)[number];

export function StoryFlow() {
  const navigate = useNavigate();
  const { step } = useParams();
  const { t } = useI18n();

  const index = STEPS.indexOf(step as Step);
  if (index === -1) return <Navigate to={`/books/create/${STEPS[0]}`} replace />;
  const current = step as Step;
  const last = index === STEPS.length - 1;

  // Interviewet findes ikke endnu, så sidste trin ender på overblikket.
  function next() {
    if (last) navigate('/', { state: { fromFlow: true } });
    else navigate(`/books/create/${STEPS[index + 1]}`);
  }

  return (
    <div className="min-h-dvh">
      <main className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-3 pb-8">
        <div className="flex items-center gap-3">
          {index === 0 ? (
            <span className="-ml-2.5 size-11" aria-hidden />
          ) : (
            <button
              type="button"
              onClick={() => navigate(-1)}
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
            {STEPS.map((s, i) => (
              <span
                key={s}
                className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i <= index ? 'bg-primary' : 'bg-base-300'}`}
              />
            ))}
          </div>
          <span className="min-w-11 text-right text-sm sv-muted">
            {t('flow.progress', { current: index + 1, total: STEPS.length })}
          </span>
        </div>

        <section key={current} className="sv-step-in mt-6 flex flex-1 flex-col">
          <h1 className="sv-display text-[32px] leading-tight">{t(`flow.${current}.title`)}</h1>
          <p className="mt-2 text-[17px] leading-relaxed sv-muted">{t(`flow.${current}.lead`)}</p>
        </section>

        <button
          type="button"
          onClick={next}
          className="btn btn-primary btn-lg mt-8 w-full text-lg font-medium"
        >
          {t(last ? 'flow.start' : 'flow.next')}
        </button>
      </main>
    </div>
  );
}
