import { loadFont as loadDmSans } from '@remotion/google-fonts/DMSans';
import { loadFont as loadNunito } from '@remotion/google-fonts/Nunito';
import type { BrandProps, PhotoFocus } from '@storvify/shared';
import { AbsoluteFill, Audio, Composition, Easing, Img, interpolate, Sequence, useCurrentFrame, useVideoConfig } from 'remotion';

// Grafik til vores opslag, renderet af workeren (render.ts). Storvifys farver
// og skrifter som på landingen: bordeaux, creme og koral, Nunito og DM Sans.

const { fontFamily: display } = loadNunito('normal', { weights: ['800'], subsets: ['latin', 'latin-ext'] });
const { fontFamily: sans } = loadDmSans('normal', { weights: ['400', '500'], subsets: ['latin', 'latin-ext'] });

const BORDEAUX = '#45062a';
const CREAM = '#fcf6ea';
const CORAL = '#ff665e';

export interface SlideProps extends BrandProps {
  headline: string;
  body: string;
  // Fx "2/5" på en carousel. Tom for et enkelt billede.
  counter: string;
  // Creme baggrund på hver anden slide, så en carousel har rytme.
  light: boolean;
  // Et foto fra biblioteket bag teksten, eller tom. Med foto er teksten creme.
  photo: string;
  // Den del af fotoet, der ses; teksten står i den modsatte side.
  photoFocus: PhotoFocus;
}

export interface ReelProps extends BrandProps {
  headline: string;
  lines: string[];
  // Et foto fra biblioteket bag teksten, eller tom.
  photo: string;
  // Den del af fotoet, der ses; teksten står i den modsatte side.
  photoFocus: PhotoFocus;
}

export const REEL_FPS = 30;
// Overskriften alene, så hver linje (én ad gangen), så en slutning med den sidste linje.
const INTRO = 2 * REEL_FPS;
const PER_LINE = 3 * REEL_FPS;
const OUTRO = 2 * REEL_FPS;

export function reelFrames(lines: number): number {
  return INTRO + lines * PER_LINE + OUTRO;
}

/** En sætning i oplæsningen og sekundet i lyden, hvor den begynder. */
export interface ListenLine {
  text: string;
  at: number;
}

export interface ListenProps extends BrandProps {
  headline: string;
  // "Eksempel fra en Storvify-bog". Uddraget er opdigtet og skal sige det.
  label: string;
  lines: ListenLine[];
  // Oplæsningen som data-URL (audio/mpeg), så intet skal ligge i bucket'en.
  audio: string;
  // Lydens længde i sekunder.
  seconds: number;
}

// Overskriften alene, før stemmen begynder.
const LISTEN_DELAY = REEL_FPS;

export function listenFrames(seconds: number): number {
  return LISTEN_DELAY + Math.ceil(seconds * REEL_FPS) + OUTRO;
}

/**
 * Fotoet fylder hele billedet, beskåret om den del, der skal ses (focus), med
 * en fade i Storvifys bordeaux fra den anden side, hvor teksten står, så den
 * kan læses. Fotoet selv ændres ikke. scale giver en langsom zoom i en reel.
 */
function Photo({ src, focus, scale = 1 }: { src: string; focus: PhotoFocus; scale?: number }) {
  const position = { left: '25% 50%', center: '50% 50%', right: '75% 50%' }[focus];
  // 100 %-stoppet ligger i retningens ende, og dér står teksten (modsat focus);
  // ved center i bunden.
  const direction = { left: 'to right', center: 'to bottom', right: 'to left' }[focus];
  return (
    <AbsoluteFill>
      <Img src={src} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: position, scale: String(scale) }} />
      <AbsoluteFill style={{ background: `linear-gradient(${direction}, ${BORDEAUX}00 0%, ${BORDEAUX}88 45%, ${BORDEAUX}f0 100%)` }} />
    </AbsoluteFill>
  );
}

// Med foto står teksten i den side, fotoet ikke viser (modsat focus).
function textSide(photo: string, focus: PhotoFocus) {
  if (!photo || focus === 'center') return {};
  return { maxWidth: '70%', alignSelf: focus === 'left' ? 'flex-end' : 'flex-start' } as const;
}

// Overskriften brydes, hvor Claude har sat et linjeskift (prompt v10), og
// ellers i lige lange linjer, så et ord aldrig står alene til sidst.
const headlineWrap = { whiteSpace: 'pre-line', textWrap: 'balance' } as const;

// Vores logo fra biblioteket, ellers "Storvify" som tekst. Fast højde, så
// logoet fylder det samme i hver grafik.
function Logo({ color, src }: { color: string; src: string }) {
  if (src) return <Img src={src} style={{ height: 56, width: 'auto', maxWidth: 360, objectFit: 'contain' }} />;
  return <div style={{ fontFamily: display, fontWeight: 800, fontSize: 44, color, letterSpacing: -0.5 }}>Storvify</div>;
}

// Et lille element fra biblioteket, hvor den koralfarvede streg står; ellers stregen.
function Accent({ src, width, opacity }: { src: string; width: number; opacity: number }) {
  if (src) return <Img src={src} style={{ maxHeight: 120, maxWidth: 200, objectFit: 'contain', opacity }} />;
  return <div style={{ width, height: 10, borderRadius: 5, background: CORAL }} />;
}

export function Slide({ headline, body, counter, light, photo, photoFocus, logo, accent, backdrop, accentOpacity, backdropOpacity }: SlideProps) {
  const bg = light && !photo ? CREAM : BORDEAUX;
  const fg = light && !photo ? BORDEAUX : CREAM;
  return (
    <AbsoluteFill style={{ background: bg }}>
      {photo && <Photo src={photo} focus={photoFocus} />}
      {/* Stort og svagt bag teksten, kun uden foto (fotoet er baggrunden). */}
      {backdrop && !photo && (
        <Img
          src={backdrop}
          style={{ position: 'absolute', right: -80, bottom: -80, width: 720, height: 720, objectFit: 'contain', opacity: backdropOpacity }}
        />
      )}
      {/* Teksten i sit eget lag efter fotoet, så den altid ligger øverst. */}
      <AbsoluteFill style={{ padding: 96, justifyContent: 'space-between' }}>
        <Accent src={accent} width={96} opacity={accentOpacity} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 40, ...textSide(photo, photoFocus) }}>
          <div style={{ fontFamily: display, fontWeight: 800, fontSize: 84, lineHeight: 1.08, color: fg, ...headlineWrap }}>{headline}</div>
          {body && <div style={{ fontFamily: sans, fontSize: 44, lineHeight: 1.4, color: fg, opacity: 0.88, textWrap: 'balance' }}>{body}</div>}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <Logo color={fg} src={logo} />
          {counter && <div style={{ fontFamily: sans, fontSize: 32, color: fg, opacity: 0.7 }}>{counter}</div>}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

export function Reel({ headline, lines, photo, photoFocus, logo, accent, backdrop, accentOpacity, backdropOpacity }: ReelProps) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  // Ind med en blød opbremsning; ud går hurtigere end ind.
  const ease = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.23, 1, 0.32, 1) } as const;
  const fade = (start: number) => interpolate(frame, [start, start + 14], [0, 1], ease);
  const rise = (start: number, from: number) => interpolate(frame, [start, start + 20], [from, 0], ease);
  // Én linje ad gangen under overskriften; den næste afløser den forrige.
  const startOf = (i: number) => INTRO + i * PER_LINE;
  const leave = (i: number) =>
    i === lines.length - 1 ? 1 : interpolate(frame, [startOf(i + 1) - 8, startOf(i + 1)], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: BORDEAUX }}>
      {photo && <Photo src={photo} focus={photoFocus} scale={interpolate(frame, [0, durationInFrames], [1, 1.08])} />}
      {/* Stort og svagt bag teksten, kun uden foto, som på et billede. */}
      {backdrop && !photo && (
        <Img
          src={backdrop}
          style={{ position: 'absolute', right: -120, bottom: 160, width: 900, height: 900, objectFit: 'contain', opacity: backdropOpacity }}
        />
      )}
      {/* Accenten øverst og logoet nederst hele videoen, så hver frame ligner et Storvify-opslag. */}
      <AbsoluteFill style={{ padding: '200px 96px', justifyContent: 'space-between' }}>
        <Accent src={accent} width={96} opacity={accentOpacity} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 56, ...textSide(photo, photoFocus) }}>
          <div style={{ fontFamily: display, fontWeight: 800, fontSize: 96, lineHeight: 1.08, color: CREAM, ...headlineWrap, opacity: fade(0), translate: `0 ${rise(0, 40)}px` }}>
            {headline}
          </div>
          {/* Alle linjer ligger i samme felt, så feltet har den højeste linjes
              højde fra første frame. Ellers rykker overskriften, når en linje kommer. */}
          <div style={{ display: 'grid' }}>
            {lines.map((line, i) => (
              <div
                key={i}
                style={{ gridArea: '1 / 1', fontFamily: sans, fontSize: 54, lineHeight: 1.35, color: CREAM, textWrap: 'balance', opacity: fade(startOf(i)) * leave(i) * 0.92, translate: `0 ${rise(startOf(i), 16)}px` }}
              >
                {line}
              </div>
            ))}
          </div>
        </div>
        <Logo color={CREAM} src={logo} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

/**
 * "Lyt til et eksempel": et opdigtet uddrag læst op med en af Storvifys
 * stemmer. Sætningen, der læses, står stort midt på skærmen og skifter i
 * takt med stemmen; mærkaten nederst siger, at det er et eksempel.
 */
export function Listen({ headline, label, lines, audio, logo, accent, accentOpacity }: ListenProps) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const fade = (start: number) =>
    interpolate(frame, [start, start + 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const startOf = (line: ListenLine) => LISTEN_DELAY + Math.round(line.at * REEL_FPS);
  const current = [...lines].reverse().find((line) => frame >= startOf(line));
  const outroStart = durationInFrames - OUTRO;
  return (
    <AbsoluteFill style={{ background: BORDEAUX, padding: '200px 96px', justifyContent: 'space-between' }}>
      <Sequence from={LISTEN_DELAY}>
        <Audio src={audio} />
      </Sequence>
      <div style={{ fontFamily: display, fontWeight: 800, fontSize: 72, lineHeight: 1.1, color: CREAM, ...headlineWrap, opacity: fade(0) }}>
        {headline}
      </div>
      {current && (
        <div
          key={current.at}
          style={{ fontFamily: sans, fontSize: 60, lineHeight: 1.35, color: CREAM, textWrap: 'balance', opacity: fade(startOf(current)) * 0.95 }}
        >
          {current.text}
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
        <div style={{ fontFamily: sans, fontSize: 34, color: CREAM, opacity: 0.75 }}>{label}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, opacity: 0.6 + 0.4 * fade(outroStart) }}>
          <Accent src={accent} width={72} opacity={accentOpacity} />
          <Logo color={CREAM} src={logo} />
        </div>
      </div>
    </AbsoluteFill>
  );
}

export function RemotionRoot() {
  return (
    <>
      <Composition
        id="Slide"
        component={Slide}
        width={1080}
        height={1350}
        fps={1}
        durationInFrames={1}
        defaultProps={{ headline: 'Storvify', body: '', counter: '', light: false, photo: '', photoFocus: 'center', logo: '', accent: '', backdrop: '', accentOpacity: 1, backdropOpacity: 0.18 }}
      />
      <Composition
        id="Reel"
        component={Reel}
        width={1080}
        height={1920}
        fps={REEL_FPS}
        durationInFrames={reelFrames(1)}
        defaultProps={{ headline: 'Storvify', lines: [''], photo: '', photoFocus: 'center', logo: '', accent: '', backdrop: '', accentOpacity: 1, backdropOpacity: 0.18 }}
        calculateMetadata={({ props }) => ({ durationInFrames: reelFrames(props.lines.length) })}
      />
      <Composition
        id="Listen"
        component={Listen}
        width={1080}
        height={1920}
        fps={REEL_FPS}
        durationInFrames={listenFrames(1)}
        defaultProps={{ headline: 'Storvify', label: '', lines: [], audio: '', seconds: 1, logo: '', accent: '', backdrop: '', accentOpacity: 1, backdropOpacity: 0.18 }}
        calculateMetadata={({ props }) => ({ durationInFrames: listenFrames(props.seconds) })}
      />
    </>
  );
}
