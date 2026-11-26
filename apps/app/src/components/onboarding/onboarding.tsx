import { useCompleteOnboarding, useProfile, useUpdateDisplay } from '@storvify/api-client';
import { motion } from 'motion/react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useI18n, type Key } from '../../i18n/i18n';
import { ThemePicker } from '../account/theme-picker';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';

// Onboardingen i dashboardet for en ny bruger (#119): først temaet (#124), så
// en kort tur (#121) og til sidst "Vil du starte din bog nu?" (#122). Den
// vises, til profilen er markeret som onboardet; det sker, når turen springes
// over, eller når modalen lukkes. Genindlæses siden undervejs, starter den
// forfra.

type Phase = 'theme' | 'tour' | 'start';

export function Onboarding({ userId }: { userId: string }) {
  const [phase, setPhase] = useState<Phase>('theme');
  const complete = useCompleteOnboarding(userId);
  const navigate = useNavigate();

  if (phase === 'theme') return <ThemeStep userId={userId} onDone={() => setPhase('tour')} />;
  if (phase === 'tour') return <Tour onSkip={() => complete.mutate()} onDone={() => setPhase('start')} />;
  return (
    <StartModal
      onStart={() => {
        complete.mutate();
        navigate('/books/create');
      }}
      onLater={() => complete.mutate()}
    />
  );
}

// ---------------------------------------------------------------- Ark

// Et bundark på mobil og en dialog midt på skærmen fra sm, som HelpSheet.
// Escape, klik udenfor og træk ned lukker det; så kaldes onClose.
function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const drag = useDragToClose(() => ref.current?.close());

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" aria-labelledby={titleId} onClose={onClose}>
      <motion.div
        {...drag.sheet}
        className="modal-box flex max-h-[90dvh] flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-lg sm:p-8"
      >
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-4 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <h2 id={titleId} className="sv-display text-[26px] leading-tight">
          {title}
        </h2>
        {children}
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{title}</button>
      </form>
    </dialog>
  );
}

// Lys er valgt på forhånd (profilens standard), og temaet skifter med det
// samme, fordi valget gemmes i profilen (DisplaySync). Springes trinnet over,
// bliver det, der står.
function ThemeStep({ userId, onDone }: { userId: string; onDone: () => void }) {
  const { t } = useI18n();
  const theme = useProfile(userId).data?.theme ?? 'light';
  const update = useUpdateDisplay(userId);
  const hintId = useId();
  const closed = useRef(false);
  // Næste og Spring over lukker begge arket; onDone kaldes kun én gang.
  const done = () => {
    if (closed.current) return;
    closed.current = true;
    onDone();
  };

  return (
    <Sheet title={t('onboarding.theme.title')} onClose={done}>
      <p id={hintId} className="sv-muted mt-1.5 text-15 leading-snug">
        {t('onboarding.theme.hint')}
      </p>
      <div className="mt-5">
        <ThemePicker
          name="onboarding"
          labelledBy={hintId}
          value={theme}
          onChange={(value) => update.mutate({ theme: value })}
        />
      </div>
      <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={done} className="btn btn-ghost btn-lg rounded-full text-lg font-medium">
          {t('onboarding.skip')}
        </button>
        <button type="button" onClick={done} className="btn btn-primary btn-lg rounded-full text-lg font-medium">
          {t('onboarding.next')}
        </button>
      </div>
    </Sheet>
  );
}

function StartModal({ onStart, onLater }: { onStart: () => void; onLater: () => void }) {
  const { t } = useI18n();
  const started = useRef(false);

  return (
    <Sheet
      title={t('onboarding.start.title')}
      onClose={() => {
        if (!started.current) onLater();
      }}
    >
      <p className="sv-muted mt-1.5 text-[17px] leading-relaxed">{t('onboarding.start.text')}</p>
      <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <form method="dialog" className="contents">
          <button type="submit" className="btn btn-ghost btn-lg rounded-full text-lg font-medium">
            {t('onboarding.start.later')}
          </button>
        </form>
        <button
          type="button"
          onClick={() => {
            started.current = true;
            onStart();
          }}
          className="btn btn-primary btn-lg rounded-full text-lg font-medium"
        >
          {t('onboarding.start.go')}
        </button>
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------- Turen

// Hvert trin peger på et element med data-tour. Står det samme mål flere
// steder (fx "Ny bog" i headeren på desktop og som kort på mobil), bruges det
// første, der er synligt. Et trin uden synligt mål springes over.
const steps: { target: string; text: Key }[] = [
  { target: 'new-book', text: 'onboarding.tour.newBook' },
  { target: 'continue', text: 'onboarding.tour.continue' },
  { target: 'profile', text: 'onboarding.tour.profile' },
];

function findTarget(target: string): HTMLElement | null {
  const all = document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`);
  return [...all].find((element) => element.getClientRects().length > 0) ?? null;
}

type Rect = { top: number; left: number; width: number; height: number };

// Afstand mellem elementet og fremhævningen, og mellem fremhævningen og boblen.
const PAD = 8;
const GAP = 12;

function Tour({ onSkip, onDone }: { onSkip: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const [visible] = useState(() => steps.filter((step) => findTarget(step.target)));
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [bubbleHeight, setBubbleHeight] = useState(0);
  const bubble = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const step = visible[index];
  const last = index === visible.length - 1;

  // Uden et eneste mål er der intet at vise; så går turen direkte videre.
  useEffect(() => {
    if (visible.length === 0) onDone();
  }, [visible, onDone]);

  // Rul målet frem, og følg det, mens siden ruller eller skifter størrelse.
  useEffect(() => {
    if (!step) return;
    const element = findTarget(step.target);
    if (!element) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    let frame = 0;
    const measure = () => {
      const box = element.getBoundingClientRect();
      setRect((previous) =>
        previous &&
        previous.top === box.top &&
        previous.left === box.left &&
        previous.width === box.width &&
        previous.height === box.height
          ? previous
          : { top: box.top, left: box.left, width: box.width, height: box.height },
      );
      frame = requestAnimationFrame(measure);
    };
    measure();
    next.current?.focus();
    return () => cancelAnimationFrame(frame);
  }, [step]);

  useLayoutEffect(() => {
    if (bubble.current) setBubbleHeight(bubble.current.offsetHeight);
  }, [index, rect]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSkip]);

  if (!step || !rect) return null;

  // Boblen står under målet, hvis der er plads, ellers over det. Den holder
  // sig inden for skærmen med 16 px til kanten.
  const width = Math.min(340, window.innerWidth - 32);
  const below = rect.top + rect.height + PAD + GAP + bubbleHeight < window.innerHeight - 16;
  const top = below ? rect.top + rect.height + PAD + GAP : rect.top - PAD - GAP - bubbleHeight;
  const left = Math.min(Math.max(16, rect.left + rect.width / 2 - width / 2), window.innerWidth - width - 16);

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={t('onboarding.tour.label')}>
      {/* Fremhævningen: et hul i fladen omkring målet. Klik på siden bag gør intet. */}
      <div
        aria-hidden
        className="pointer-events-none fixed rounded-[20px] shadow-[0_0_0_9999px_var(--sv-overlay)] ring-2 ring-primary transition-[top,left,width,height] duration-300 motion-reduce:transition-none"
        style={{
          top: rect.top - PAD,
          left: rect.left - PAD,
          width: rect.width + PAD * 2,
          height: rect.height + PAD * 2,
        }}
      />
      <div
        ref={bubble}
        className="fixed flex flex-col gap-4 rounded-box bg-base-100 p-5 shadow-(--sv-shadow-menu)"
        style={{ top: Math.max(16, top), left, width }}
      >
        <div className="flex flex-col gap-1">
          <span className="sv-muted text-13">
            {t('onboarding.step', { current: index + 1, total: visible.length })}
          </span>
          <p aria-live="polite" className="text-17 font-medium leading-snug">
            {t(step.text)}
          </p>
        </div>
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={onSkip} className="btn btn-ghost rounded-full">
            {t('onboarding.skip')}
          </button>
          <button
            ref={next}
            type="button"
            onClick={() => (last ? onDone() : setIndex(index + 1))}
            className="btn btn-primary rounded-full px-6"
          >
            {t(last ? 'onboarding.done' : 'onboarding.next')}
          </button>
        </div>
      </div>
    </div>
  );
}
