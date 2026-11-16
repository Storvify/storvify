import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { useSearchParams } from 'react-router';
import { useI18n } from '../../i18n/i18n';
import { XIcon } from '../icons';

// Illustrationerne ligger i public/guide.
const STEPS = [
  { key: 'guide.1', image: '/guide/5627fe19-f6d2-40d0-b44b-f5afd9705cb2.png' },
  { key: 'guide.2', image: '/guide/b54a530a-a3e3-4ab3-82bc-554c6f31f0c0.png' },
  { key: 'guide.3', image: '/guide/86d622a0-8872-4b57-a0cd-820f3d5a2684.png' },
] as const;

const SEEN_KEY = 'storvify.guideSeen';

// Er guiden lukket én gang på denne enhed, åbner den ikke af sig selv igen.
// Lageret kan være spærret (privat vindue); så vises den som før.
export function guideSeen() {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markGuideSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Intet gemt; guiden kan åbne igen næste gang.
  }
}

// Mini-guiden oven på interviewet, første gang man skal fortælle med stemmen
// (docs/STORY_FLOW.md). Trinnet står i URL'en (?guide=1-3), så den holder ved en
// genindlæsning. Alle skift erstatter posten i historikken, så tilbage fra
// interviewet altid lander på storyflowet. "Spring over", "Start interviewet" og
// luk markerer den som set, og man står klar ved første spørgsmål.
export function InterviewGuide() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => dialogRef.current?.close());
  const step = Number(params.get('guide'));
  const open = step >= 1 && step <= STEPS.length;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function goTo(next: number) {
    setParams({ guide: String(next) }, { replace: true });
  }
  // Ikke navigate(-1): åbnes siden direkte med ?guide=2, ville den forlade siden.
  function close() {
    markGuideSeen();
    setParams({}, { replace: true });
  }
  const current = STEPS[Math.min(Math.max(step, 1), STEPS.length) - 1] ?? STEPS[0];
  const last = step === STEPS.length;

  return (
    // Escape og klik udenfor lukker den native dialog; onClose holder URL'en med.
    <dialog
      ref={dialogRef}
      className="modal modal-bottom sm:modal-middle"
      aria-labelledby="guide-title"
      onClose={() => open && close()}
    >
      <motion.div {...drag.sheet} className="modal-box flex max-h-[90dvh] flex-col gap-0 bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-lg sm:p-8">
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <div className="flex items-center justify-between gap-3">
          <ul
            className="steps -ml-4 w-48 shrink-0"
            aria-label={t('guide.progress', { current: step, total: STEPS.length })}
          >
            {STEPS.map((s, i) => (
              <li key={s.key} className={i < step ? 'step step-primary' : 'step'}>
                <span className="sr-only">{t(`${s.key}.title`)}</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={close}
            aria-label={t('guide.close')}
            className="btn btn-ghost btn-circle -mr-2"
          >
            <XIcon className="size-5" />
          </button>
        </div>

        <section key={step} className="sv-step-in mt-6">
          {/* Fast højde, så teksten ikke hopper, mens billedet indlæses. Billederne
              har forskelligt format, og object-contain holder dem hele. */}
          <img src={current.image} alt="" className="h-48 w-full object-contain sm:h-60" />
          <p className="mt-4 text-sm sv-muted">
            {t('guide.progress', { current: step, total: STEPS.length })}
          </p>
          <h2 id="guide-title" className="sv-display mt-1 text-[28px] leading-tight">
            {t(`${current.key}.title`)}
          </h2>
          <p className="mt-3 text-[17px] leading-relaxed sv-muted">{t(`${current.key}.text`)}</p>
        </section>

        <div className="modal-action mt-8 flex-col-reverse gap-2 sm:flex-row sm:items-center">
          {step > 1 ? (
            <button type="button" onClick={() => goTo(step - 1)} className="btn btn-ghost btn-lg">
              {t('guide.back')}
            </button>
          ) : (
            <button type="button" onClick={close} className="btn btn-ghost btn-lg">
              {t('guide.skip')}
            </button>
          )}
          <button
            type="button"
            onClick={last ? close : () => goTo(step + 1)}
            className="btn btn-primary btn-lg text-lg font-medium sm:ml-auto"
          >
            {t(last ? 'guide.start' : 'guide.next')}
          </button>
        </div>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('guide.close')}</button>
      </form>
    </dialog>
  );
}
