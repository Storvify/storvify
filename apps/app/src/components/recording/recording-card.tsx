import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useI18n } from '../../i18n/i18n';
import { clock } from '../../lib/duration';
import { CheckIcon, PauseIcon, PlayIcon, RetryIcon } from '../icons';

// Ulige antal, så der er én søjle i midten. Bølgen er spejlet: stemmens dybe
// frekvenser står i midten, de lyse ude mod kanterne.
const BARS = 34;
// På et bredt kort (@5xl) er bølgen længere med samme søjler og luft: der
// kommer søjler til i begge sider i stedet for, at de bliver bredere.
const WIDE_BARS = 54;
const EXTRA = (WIDE_BARS - BARS) / 2;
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
// Fladen på knappernes cirkel. Den fyldte er hovedhandlingen.
const SOFT = 'bg-primary-content/15 text-primary-content group-hover:bg-primary-content/25';
const CREAM = 'bg-primary-content text-primary group-hover:bg-primary-content/85';
const MINT = 'bg-accent text-accent-content group-hover:brightness-95';

// Interviewets optagelse (designet I3 og I3.1 i Start/StoryFlow): et mørkt kort
// med tiden, en mint bølge, der følger stemmen, og to knapper. Under
// optagelsen er det pause og færdig, så man kan afslutte svaret direkte. På
// pause skifter de samme to pladser til fortsæt og start forfra, og bølgen
// dæmpes (#123). Søjlerne opdateres direkte i DOM'en hver frame, ikke via
// React, så telefonen ikke skal rendere 60 gange i sekundet.
export function RecordingCard({
  analyser,
  seconds,
  paused,
  onPause,
  onResume,
  onRestart,
  onFinish,
  finishLabel,
}: {
  analyser: AnalyserNode | null;
  // Optagelsens længde indtil nu.
  seconds: number;
  paused: boolean;
  onPause: () => void;
  // Uden onResume står "Færdig" på fortsæts plads på pause, fx når loftet for
  // længden er nået, så svaret stadig kan gemmes.
  onResume?: () => void;
  onRestart: () => void;
  onFinish: () => void;
  // Knappen, der afslutter. Uden den står der "Færdig" som i interviewet.
  finishLabel?: string;
}) {
  const { t } = useI18n();
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  // "Start forfra" er trykket og venter på et ja, så et fejltryk ikke sletter
  // optagelsen.
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!analyser || paused || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const data = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0;
    function draw() {
      analyser!.getByteFrequencyData(data);
      // De yderste søjler vises kun på et bredt kort; så spredes båndene over alle.
      const wide = (bars.current[0]?.getClientRects().length ?? 0) > 0;
      const count = wide ? WIDE_BARS : BARS;
      const first = wide ? 0 : EXTRA;
      for (let i = 0; i < count; i++) {
        const bar = bars.current[first + i];
        if (!bar) continue;
        const distance = spread(i, count);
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

  // "Færdig" står til højre under optagelsen og på fortsæts plads på pause,
  // når man ikke kan fortsætte.
  const finish = (
    <RoundButton
      surface={CREAM}
      icon={<CheckIcon className="size-7" />}
      label={finishLabel ?? t('interview.finishShort')}
      onClick={onFinish}
    />
  );

  // Optagelse og pause har samme opbygning (tid, bølge, to knapper), så kortet
  // ikke hopper i højden, når man skifter. På en kort telefon (fx iPhone SE)
  // er kortet lavere, så ledetrådene over det kan ses, mens man taler. Er
  // kortet selv mindst 42rem bredt (@2xl, uanset skærmen), står det vandret;
  // tiden til venstre er lige så bred som knapperne til højre, så bølgen står
  // midt i kortet. Smallere, fx på minder, står det stablet som på mobil.
  return (
    <div className="@container w-full">
      <div className="sv-recorder flex w-full flex-col items-center gap-6 rounded-3xl bg-primary px-6 py-7 text-primary-content max-sm:[@media(max-height:700px)]:gap-4 max-sm:[@media(max-height:700px)]:py-5 @2xl:min-h-40 @2xl:short:min-h-32 @2xl:flex-row @2xl:justify-between @2xl:gap-4 @2xl:px-8">
        <div
          className="flex flex-col items-center gap-1.5 @2xl:w-44 @2xl:shrink-0 @2xl:items-start"
          aria-live="polite"
        >
          <p className="sv-eyebrow flex items-center gap-2 text-primary-content/80">
            {paused ? (
              <PauseIcon className="size-3.5" />
            ) : (
              <span className="size-2.5 animate-pulse rounded-full bg-accent" aria-hidden />
            )}
            {t(paused ? 'interview.paused' : 'interview.recording')}
          </p>
          <p className="sv-display text-[44px] leading-none tabular-nums max-sm:[@media(max-height:700px)]:text-[36px] @2xl:text-4xl">
            {clock(seconds)}
          </p>
        </div>

        {/* På pause står bølgen stille og dæmpet, så kortet bevarer sin højde. */}
        {!confirming && (
          <div
            className={`flex h-[88px] w-full items-center justify-center transition-opacity max-sm:[@media(max-height:700px)]:h-14 @2xl:h-26 @2xl:w-auto @2xl:min-w-0 @2xl:flex-1 ${paused ? 'opacity-40' : ''}`}
            aria-hidden
          >
            {/* Fade på søjlerne selv, ikke hele feltet, så den også ses, når feltet er bredere end bølgen. */}
            {/* Vandret (@2xl) er bølgen op til 314 px bred, og luften mellem søjlerne fordeles. På et bredt kort (@5xl) har den flere søjler og er ca. 536 px. */}
            <div className="sv-wave-fade flex h-full max-w-full items-center gap-1 @2xl:w-full @2xl:max-w-[314px] @2xl:justify-between @2xl:gap-0.5 @5xl:w-auto @5xl:max-w-full @5xl:justify-center @5xl:gap-1">
              {Array.from({ length: WIDE_BARS }, (_, i) => {
                const outer = i < EXTRA || i >= EXTRA + BARS;
                // Hvilestillingen afhænger af, hvor mange søjler der vises.
                const style = {
                  '--rest': resting(outer ? 1 : spread(i - EXTRA, BARS)),
                  '--rest-wide': resting(spread(i, WIDE_BARS)),
                } as CSSProperties;
                return (
                  <span
                    key={i}
                    ref={(el) => {
                      bars.current[i] = el;
                    }}
                    className={`h-full w-1.5 rounded-full bg-gradient-to-b from-accent to-[#9FEBDD] transition-transform duration-75 [transform:scaleY(var(--rest))] @5xl:[transform:scaleY(var(--rest-wide))] ${outer ? 'hidden @5xl:block' : ''}`}
                    style={style}
                  />
                );
              })}
            </div>
          </div>
        )}

        {confirming ? (
          <div
            role="alertdialog"
            aria-labelledby="restart-confirm"
            className="flex w-full flex-col items-center gap-3 @2xl:w-auto @2xl:items-end"
          >
            <p id="restart-confirm" className="text-center text-[17px] font-medium @2xl:text-right">
              {t('interview.restartConfirm')}
            </p>
            <div className="flex w-full flex-col-reverse gap-2.5 sm:w-auto sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => {
                  setConfirming(false);
                  onRestart();
                }}
                className="btn btn-ghost btn-lg rounded-full text-base font-medium text-primary-content hover:bg-primary-content/10"
              >
                <RetryIcon className="size-5" />
                {t('interview.restartDelete')}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => setConfirming(false)}
                className="btn btn-lg rounded-full border-0 bg-primary-content text-base font-bold text-primary hover:bg-primary-content/85"
              >
                {t('interview.restartKeep')}
              </button>
            </div>
          </div>
        ) : (
          // To faste pladser: pause / fortsæt til venstre og færdig / start
          // forfra til højre, så intet flytter sig, når man pauser. Under
          // optagelsen er "Færdig" den fyldte, på pause "Fortsæt", så start
          // forfra aldrig er den fremhævede knap.
          <div className="flex justify-center gap-12 @2xl:w-44 @2xl:shrink-0 @2xl:justify-end @2xl:gap-3">
            {!paused ? (
              <RoundButton
                surface={SOFT}
                icon={<PauseIcon className="size-7" />}
                label={t('interview.pause')}
                onClick={onPause}
              />
            ) : onResume ? (
              <RoundButton
                surface={MINT}
                icon={<PlayIcon className="size-7" />}
                label={t('interview.resume')}
                onClick={onResume}
              />
            ) : (
              finish
            )}
            {paused ? (
              <RoundButton
                surface={SOFT}
                icon={<RetryIcon className="size-7" />}
                label={t('interview.restart')}
                onClick={() => setConfirming(true)}
              />
            ) : (
              finish
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// En rund knap med teksten under. Cirklen og teksten er ét trykfelt, og
// pladsen har fast bredde, så knapperne ikke flytter sig, når teksten skifter.
function RoundButton({
  surface,
  icon,
  label,
  onClick,
}: {
  surface: string;
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-20 flex-col items-center gap-2 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-content"
    >
      <span
        className={`flex size-16 items-center justify-center rounded-full transition group-active:scale-95 ${surface}`}
      >
        {icon}
      </span>
      <span className="whitespace-nowrap text-[15px] font-medium">{label}</span>
    </button>
  );
}
