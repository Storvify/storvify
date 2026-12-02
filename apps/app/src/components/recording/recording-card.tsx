import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useI18n } from '../../i18n/i18n';
import { clock } from '../../lib/duration';
import { CheckIcon, PauseIcon, PlayIcon, RetryIcon, TrashIcon, XIcon } from '../icons';
import {
  MAIN_CIRCLE,
  MAIN_ICON,
  MAIN_LABEL,
  MAIN_SLOT,
  SIDE_CIRCLE,
  SIDE_LABEL,
  SIDE_SLOT,
  SLOT,
  SLOTS,
} from './slots';

// Ulige antal, så der er én søjle i midten. Bølgen er spejlet: stemmens dybe
// frekvenser står i midten, de lyse ude mod kanterne.
const BARS = 34;
// Frekvensbåndene fra midten og ud, ca. 90-2800 Hz, hvor talen ligger.
const BINS = 33;
// Laveste højde, så bølgen ikke forsvinder, når man tier.
const REST = 0.12;

// Søjlens afstand fra bølgens midte, fra 0 i midten til 1 yderst.
function spread(i: number, count: number) {
  const half = (count - 1) / 2;
  return Math.abs(i - half) / half;
}

// Uden lyd (eller med reduceret bevægelse) står en rolig, spejlet bølge.
function resting(distance: number) {
  return REST + 0.35 * Math.cos((distance * Math.PI) / 2);
}
// Midten under optagelsen: pause og fortsæt står lyst som sidepladserne, og
// behold (ved start forfra) fyldt, så det er det sikre valg.
const PLAIN = 'border border-base-300 bg-base-100 text-base-content group-hover:border-base-content/20';
const FILLED = 'bg-primary text-primary-content group-hover:brightness-110';

// Interviewets optagelse (designet I3 og I3.1 i Start/StoryFlow): et kort i
// temaets egen flade (som sideknapperne, så det passer i lys, mørk og høj
// kontrast) med tiden og en mint bølge, der følger stemmen, og under det bundens tre
// pladser (slots.ts), så knapperne står præcis, hvor svar, mikrofonen og skriv
// stod: start forfra, pause og færdig. På pause bliver pause til fortsæt, og
// bølgen dæmpes (#123). Søjlerne opdateres direkte i DOM'en hver frame, ikke
// via React, så telefonen ikke skal rendere 60 gange i sekundet.
export function RecordingCard({
  analyser,
  seconds,
  paused,
  onPause,
  onResume,
  onRestart,
  onFinish,
  finishLabel,
  pausedLabel,
  progress,
  onClose,
}: {
  analyser: AnalyserNode | null;
  // Optagelsens længde indtil nu.
  seconds: number;
  paused: boolean;
  onPause: () => void;
  // Uden onResume er fortsæt slukket på pause, fx når loftet for længden er
  // nået; svaret kan stadig gemmes med "Færdig".
  onResume?: () => void;
  onRestart: () => void;
  onFinish: () => void;
  // Knappen, der afslutter. Uden den står der "Færdig" som i interviewet.
  finishLabel?: string;
  // Teksten over tiden på pause. Uden den står der "På pause".
  pausedLabel?: string;
  // Hvor langt der er til emnets minimum, fra 0 til 1, med optagelsen, der er
  // i gang. Under 1 står "Færdig" slukket med en ring, der fyldes, og kan
  // ikke gemme endnu: et tryk viser et tip midt over knapperne et øjeblik,
  // mens optagelsen fortsætter. Kan optagelsen ikke fortsætte (uden onResume),
  // kan man altid gemme, så man aldrig sidder fast. Uden progress er
  // "Færdig" altid fyldt.
  progress?: number;
  // Lukker kortet uden at gemme eller slette: et kryds i hjørnet. Uden den
  // står der intet kryds.
  onClose?: () => void;
}) {
  const { t } = useI18n();
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  // "Start forfra" er trykket og venter på et ja, så et fejltryk ikke sletter
  // optagelsen. Optagelsen holder pause imens.
  const [confirming, setConfirming] = useState(false);
  // Slet står, hvor start forfra stod, så et dobbelttryk ville ramme den. Et
  // tryk lige efter, at spørgsmålet er vist, tæller derfor ikke.
  const confirmedAt = useRef(0);
  const short = progress !== undefined && progress < 1;
  const locked = short && onResume !== undefined;
  // "Færdig" er trykket før minimum: tippet står et øjeblik midt over rækken
  // og forsvinder af sig selv.
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(false), 3000);
    return () => clearTimeout(timer);
  }, [hint]);

  useEffect(() => {
    if (!analyser || paused || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const data = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0;
    function draw() {
      analyser!.getByteFrequencyData(data);
      for (let i = 0; i < BARS; i++) {
        const bar = bars.current[i];
        if (!bar) continue;
        const distance = spread(i, BARS);
        // Lidt lavere ude mod kanterne.
        const level = (data[1 + Math.round(distance * BINS)] ?? 0) / 255;
        const scale = REST + (1 - REST) * level * (1 - distance * 0.45);
        bar.style.transform = `scaleY(${scale})`;
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [analyser, paused]);

  // Optagelse, pause og start forfra har samme opbygning (tid, bølge eller
  // spørgsmål, tre pladser), så intet hopper, når man skifter. Kortet er lige
  // så smalt på desktop som på mobil. På en kort telefon (fx iPhone SE) er det
  // lavere, så ledetrådene over det kan ses, mens man taler.
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div className="relative flex w-full max-w-xl flex-col items-center gap-5 rounded-3xl border border-base-300 bg-base-100 px-6 py-6 text-base-content max-sm:short:gap-3 max-sm:short:py-4">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t('interview.closeRecorder')}
            className="btn btn-ghost btn-circle btn-sm absolute top-3 right-3 sv-muted"
          >
            <XIcon className="size-5" />
          </button>
        )}
        <div className="flex flex-col items-center gap-1.5" aria-live="polite">
          <p className="sv-eyebrow sv-muted flex items-center gap-2">
            {paused ? (
              <PauseIcon className="size-3.5" />
            ) : (
              <span className="size-2.5 animate-pulse rounded-full bg-accent" aria-hidden />
            )}
            {paused ? (pausedLabel ?? t('interview.paused')) : t('interview.recording')}
          </p>
          <p className="sv-display text-[44px] leading-none tabular-nums max-sm:short:text-[36px]">
            {clock(seconds)}
          </p>
        </div>

        {/* På pause står bølgen stille og dæmpet, så kortet bevarer sin højde.
            Spørgsmålet ved "Start forfra" står på bølgens plads. */}
        {confirming ? (
          <p
            id="recorder-ask"
            className="flex h-[88px] w-full items-center justify-center text-center text-[17px] font-medium leading-snug max-sm:short:h-14"
          >
            {t('interview.restartConfirm')}
          </p>
        ) : (
          <div
            className={`flex h-[88px] w-full items-center justify-center transition-opacity max-sm:short:h-14 ${paused ? 'opacity-40' : ''}`}
            aria-hidden
          >
            {/* Fade på søjlerne selv, ikke hele feltet, så den også ses, når feltet er bredere end bølgen. */}
            <div className="sv-wave-fade flex h-full max-w-full items-center gap-1">
              {Array.from({ length: BARS }, (_, i) => (
                <span
                  key={i}
                  ref={(el) => {
                    bars.current[i] = el;
                  }}
                  className="h-full w-1.5 rounded-full bg-accent transition-transform duration-75 [transform:scaleY(var(--rest))]"
                  style={{ '--rest': resting(spread(i, BARS)) } as CSSProperties}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {confirming ? (
        // Slet til venstre, hvor start forfra stod, og behold i midten, hvor
        // pause / fortsæt stod. Højre står tom.
        <div role="alertdialog" aria-labelledby="recorder-ask" className={SLOTS}>
          <SideButton
            icon={<TrashIcon className="size-5" />}
            label={t('interview.restartDeleteShort')}
            onClick={() => {
              if (Date.now() - confirmedAt.current < 500) return;
              setConfirming(false);
              onRestart();
            }}
          />
          <MainButton
            autoFocus
            surface={FILLED}
            icon={<CheckIcon className={MAIN_ICON} />}
            label={t('interview.restartKeep')}
            onClick={() => setConfirming(false)}
          />
          <span />
        </div>
      ) : (
        // Start forfra, pause / fortsæt og færdig på svar, mikrofonen og
        // skrivs pladser. "Færdig" er fyldt (eller fyldes med ringen op mod
        // minimum), så det er hovedhandlingen, mens start forfra aldrig er
        // fremhævet. Uden onResume (loftet for længden
        // er nået) står fortsæt slukket.
        <div className={`relative ${SLOTS}`}>
          {/* Tippet ved en låst "Færdig" står et øjeblik midt over rækken, så
              det aldrig løber ud over kanten på en smal telefon. */}
          <span
            aria-hidden
            className={`pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded-xl bg-neutral px-3 py-1.5 text-sm font-medium whitespace-nowrap text-neutral-content transition-opacity duration-200 ${hint ? 'opacity-100' : 'opacity-0'}`}
          >
            {t('interview.notEnough')}
          </span>
          <span aria-live="polite" className="sr-only">
            {hint && t('interview.notEnough')}
          </span>
          <SideButton
            icon={<RetryIcon className="size-5" />}
            label={t('interview.restart')}
            // Optagelsen holder pause, mens man svarer, og bliver på pause,
            // hvis man beholder den.
            onClick={() => {
              if (!paused) onPause();
              confirmedAt.current = Date.now();
              setConfirming(true);
            }}
          />
          {paused ? (
            <MainButton
              surface={PLAIN}
              icon={<PlayIcon className={MAIN_ICON} />}
              label={t('interview.resume')}
              onClick={onResume}
            />
          ) : (
            <MainButton
              surface={PLAIN}
              icon={<PauseIcon className={MAIN_ICON} />}
              label={t('interview.pause')}
              onClick={onPause}
            />
          )}
          <SideButton
            filled={!short}
            progress={short ? progress : undefined}
            disabled={locked}
            icon={<CheckIcon className="size-5" />}
            label={finishLabel ?? t('interview.finishShort')}
            onClick={locked ? () => setHint(true) : onFinish}
          />
        </div>
      )}
    </div>
  );
}

// Den store knap i midten. Uden onClick er den slukket.
function MainButton({
  autoFocus = false,
  surface,
  icon,
  label,
  onClick,
}: {
  autoFocus?: boolean;
  surface: string;
  icon: ReactNode;
  label: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      autoFocus={autoFocus}
      className={`${SLOT} ${MAIN_SLOT} disabled:opacity-40`}
    >
      <span className={`${MAIN_CIRCLE} group-disabled:scale-100 ${surface}`}>{icon}</span>
      <span className={MAIN_LABEL}>{label}</span>
    </button>
  );
}

// En lille knap i siden. Den fyldte er hovedhandlingen og er bordeaux med creme
// ikon i begge temaer (sv-book), så det er tydeligt, at man kan gemme. Med progress står en
// ring rundt om cirklen, der fyldes fra toppen og med uret. Slukket
// (disabled) er den dæmpet, men kan stadig trykkes, så et tip kan vises.
function SideButton({
  filled = false,
  progress,
  disabled = false,
  icon,
  label,
  onClick,
}: {
  filled?: boolean;
  progress?: number;
  disabled?: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-disabled={disabled || undefined}
      className={`${SLOT} ${SIDE_SLOT}`}
    >
      <span
        className={`${SIDE_CIRCLE} ${filled ? 'sv-book border-primary bg-primary text-primary-content group-hover:border-primary' : ''} ${disabled ? 'text-base-content/40 group-hover:border-base-300' : ''}`}
      >
        {progress !== undefined && (
          // -inset-[5px]: cirklen har en kant på 1 px, så ringen bliver 56 px og står midt om den.
          <svg viewBox="0 0 56 56" className="absolute -inset-[5px] -rotate-90" aria-hidden>
            <circle cx="28" cy="28" r="26.5" fill="none" strokeWidth="3" className="stroke-base-300" />
            <circle
              cx="28"
              cy="28"
              r="26.5"
              pathLength={1}
              fill="none"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={`${progress} 1`}
              className="stroke-primary transition-[stroke-dasharray] duration-700 ease-out motion-reduce:transition-none"
            />
          </svg>
        )}
        {icon}
      </span>
      <span className={`whitespace-nowrap ${SIDE_LABEL} ${disabled ? 'opacity-50' : ''}`}>{label}</span>
    </button>
  );
}
