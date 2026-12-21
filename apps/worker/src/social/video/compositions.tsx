import { loadFont as loadDmSans } from '@remotion/google-fonts/DMSans';
import { loadFont as loadNunito } from '@remotion/google-fonts/Nunito';
import type { BrandProps, PhotoFocus, SlideLayout } from '@storvify/shared';
import { AbsoluteFill, Audio, Composition, Easing, Img, interpolate, Sequence, useCurrentFrame, useVideoConfig } from 'remotion';

// Grafik til vores opslag, renderet af workeren (render.ts). Storvifys farver
// og skrifter som på landingen: bordeaux, creme og koral, Nunito og DM Sans.

const { fontFamily: display } = loadNunito('normal', { weights: ['800'], subsets: ['latin', 'latin-ext'] });
const { fontFamily: sans } = loadDmSans('normal', { weights: ['400', '500'], subsets: ['latin', 'latin-ext'] });

const BORDEAUX = '#45062a';
const CREAM = '#fcf6ea';
const CORAL = '#ff665e';

export interface SlideProps extends BrandProps {
  // Opsætningen (slideLayout i shared). Udeladt: overlay.
  layout?: SlideLayout;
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
  // split: fotoet øverst og teksten på creme under, så den aldrig dækker
  // mennesker. Udeladt: overlay.
  layout?: 'overlay' | 'split';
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

// Overskriften brydes, hvor Claude har sat et linjeskift (prompt v10), og
// ellers i lige lange linjer, så et ord aldrig står alene til sidst.
const headlineWrap = { whiteSpace: 'pre-line', textWrap: 'balance' } as const;

// Vores logo fra biblioteket, ellers "Storvify" som tekst. En fast boks, som
// logoet fylder ud: et ordmærke bliver bredt, et symbol (S'et) bliver højt, så
// det ikke forsvinder.
function Logo({ color, src, corner = 'left bottom' }: { color: string; src: string; corner?: 'left bottom' | 'right top' | 'right center' }) {
  if (src) return <Img src={src} style={{ height: 120, width: 360, objectFit: 'contain', objectPosition: corner }} />;
  return <div style={{ fontFamily: display, fontWeight: 800, fontSize: 44, color, letterSpacing: -0.5 }}>Storvify</div>;
}

// Et lille element fra biblioteket, hvor den koralfarvede streg står; ellers stregen.
function Accent({ src, width, opacity }: { src: string; width: number; opacity: number }) {
  if (src) return <Img src={src} style={{ maxHeight: 120, maxWidth: 200, objectFit: 'contain', opacity }} />;
  return <div style={{ width, height: 10, borderRadius: 5, background: CORAL }} />;
}

const objectPosition = (focus: PhotoFocus) => ({ left: '25% 50%', center: '50% 50%', right: '75% 50%' })[focus];

/** Fotoet øverst uden fade, teksten på creme nedenunder. */
function SplitSlide({ headline, body, counter, photo, photoFocus, logo, accent, accentOpacity }: SlideProps) {
  return (
    <AbsoluteFill style={{ background: CREAM }}>
      <Img src={photo} style={{ width: '100%', height: '56%', objectFit: 'cover', objectPosition: objectPosition(photoFocus) }} />
      <div style={{ flex: 1, padding: '64px 96px 80px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <Accent src={accent} width={96} opacity={accentOpacity} />
          <div style={{ fontFamily: display, fontWeight: 800, fontSize: 76, lineHeight: 1.08, color: BORDEAUX, ...headlineWrap }}>{headline}</div>
          {body && <div style={{ fontFamily: sans, fontSize: 38, lineHeight: 1.4, color: BORDEAUX, opacity: 0.8, textWrap: 'balance' }}>{body}</div>}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <Logo color={BORDEAUX} src={logo} />
          {counter && <div style={{ fontFamily: sans, fontSize: 32, color: BORDEAUX, opacity: 0.7 }}>{counter}</div>}
        </div>
      </div>
    </AbsoluteFill>
  );
}

/** Som et fremkaldt foto i et album: creme kant, overskriften over fotoet. */
function FrameSlide({ headline, body, counter, photo, photoFocus, logo }: SlideProps) {
  return (
    <AbsoluteFill style={{ background: CREAM, padding: '96px 96px 80px', justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ fontFamily: display, fontWeight: 800, fontSize: 72, lineHeight: 1.08, color: BORDEAUX, ...headlineWrap }}>{headline}</div>
        {body && <div style={{ fontFamily: sans, fontSize: 36, lineHeight: 1.4, color: BORDEAUX, opacity: 0.8, textWrap: 'balance' }}>{body}</div>}
      </div>
      <div style={{ background: 'white', padding: 22, paddingBottom: 72, rotate: '-1.5deg', boxShadow: '0 18px 40px rgba(69,6,42,0.18)', alignSelf: 'center', width: 760 }}>
        <Img src={photo} style={{ width: '100%', height: 600, objectFit: 'cover', objectPosition: objectPosition(photoFocus), display: 'block' }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <Logo color={BORDEAUX} src={logo} />
        {counter && <div style={{ fontFamily: sans, fontSize: 32, color: BORDEAUX, opacity: 0.7 }}>{counter}</div>}
      </div>
    </AbsoluteFill>
  );
}

/** Fotoet fylder alt og står rent; overskriften i en lille creme mærkat. */
function LabelSlide({ headline, body, counter, photo, photoFocus, logo }: SlideProps) {
  return (
    <AbsoluteFill>
      <Img src={photo} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: objectPosition(photoFocus) }} />
      <AbsoluteFill style={{ padding: 72, justifyContent: 'flex-end' }}>
        <div style={{ background: CREAM, borderRadius: 28, padding: '44px 52px', display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 820 }}>
          <div style={{ fontFamily: display, fontWeight: 800, fontSize: 64, lineHeight: 1.08, color: BORDEAUX, ...headlineWrap }}>{headline}</div>
          {body && <div style={{ fontFamily: sans, fontSize: 34, lineHeight: 1.4, color: BORDEAUX, opacity: 0.8, textWrap: 'balance' }}>{body}</div>}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 12 }}>
            <Logo color={BORDEAUX} src={logo} />
            {counter && <div style={{ fontFamily: sans, fontSize: 30, color: BORDEAUX, opacity: 0.7 }}>{counter}</div>}
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

/** Teksten er billedet: stor overskrift på bordeaux (aldrig koral som baggrund, Marc 14. dec. 2026), fotoet som et lille kort. */
function TypeSlide({ headline, body, counter, photo, photoFocus, logo }: SlideProps) {
  return (
    <AbsoluteFill style={{ background: BORDEAUX, padding: '110px 96px 80px', justifyContent: 'space-between' }}>
      <div style={{ fontFamily: display, fontWeight: 800, fontSize: 118, lineHeight: 1.02, letterSpacing: -1.5, color: CREAM, ...headlineWrap }}>{headline}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 48 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 36, flex: 1 }}>
          {body && <div style={{ fontFamily: sans, fontSize: 38, lineHeight: 1.4, color: CREAM, textWrap: 'balance' }}>{body}</div>}
          <div style={{ display: 'flex', gap: 32, alignItems: 'flex-end' }}>
            <Logo color={CREAM} src={logo} />
            {counter && <div style={{ fontFamily: sans, fontSize: 32, color: CREAM, opacity: 0.7 }}>{counter}</div>}
          </div>
        </div>
        {photo && <Img src={photo} style={{ width: 380, height: 460, borderRadius: 28, objectFit: 'cover', objectPosition: objectPosition(photoFocus) }} />}
      </div>
    </AbsoluteFill>
  );
}

export function Slide(props: SlideProps) {
  // Uden foto giver kun overlay og type mening.
  if (props.photo && props.layout === 'split') return <SplitSlide {...props} />;
  if (props.photo && props.layout === 'frame') return <FrameSlide {...props} />;
  if (props.photo && props.layout === 'label') return <LabelSlide {...props} />;
  if (props.layout === 'type') return <TypeSlide {...props} />;
  return <OverlaySlide {...props} />;
}

function OverlaySlide({ headline, body, counter, light, photo, photoFocus, logo, accent, backdrop, accentOpacity, backdropOpacity }: SlideProps) {
  const bg = light && !photo ? CREAM : BORDEAUX;
  const fg = light && !photo ? BORDEAUX : CREAM;
  return (
    <AbsoluteFill style={{ background: bg }}>
      {/* Med foto står teksten nederst, og kun den nederste del får en fade,
          så det centrale i fotoet står rent (Marc, 14. dec. 2026). */}
      {photo && (
        <AbsoluteFill>
          <Img src={photo} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: objectPosition(photoFocus) }} />
          <AbsoluteFill style={{ background: `linear-gradient(to bottom, ${BORDEAUX}00 0%, ${BORDEAUX}00 42%, ${BORDEAUX}b3 66%, ${BORDEAUX}f2 100%)` }} />
        </AbsoluteFill>
      )}
      {/* Stort og svagt bag teksten, kun uden foto (fotoet er baggrunden). */}
      {backdrop && !photo && (
        <Img
          src={backdrop}
          style={{ position: 'absolute', right: -80, bottom: -80, width: 720, height: 720, objectFit: 'contain', opacity: backdropOpacity }}
        />
      )}
      {/* Teksten i sit eget lag efter fotoet, så den altid ligger øverst. */}
      <AbsoluteFill style={{ padding: photo ? '96px 96px 80px' : 96, justifyContent: photo ? 'flex-end' : 'space-between', gap: photo ? 44 : 0 }}>
        {/* Accenten kun uden foto; på et foto er den bare støj. */}
        {!photo && <Accent src={accent} width={96} opacity={accentOpacity} />}
        <div style={{ display: 'flex', flexDirection: 'column', gap: photo ? 24 : 40 }}>
          <div style={{ fontFamily: display, fontWeight: 800, fontSize: photo ? 76 : 84, lineHeight: 1.08, color: fg, ...headlineWrap }}>{headline}</div>
          {body && <div style={{ fontFamily: sans, fontSize: photo ? 38 : 44, lineHeight: 1.4, color: fg, opacity: 0.88, textWrap: 'balance' }}>{body}</div>}
        </div>
        {/* Med foto står logoet øverst til højre, så teksten har bunden for sig selv (Marc). */}
        {(!photo || counter) && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            {!photo && <Logo color={fg} src={logo} />}
            {counter && <div style={{ fontFamily: sans, fontSize: 32, color: fg, opacity: 0.7, marginLeft: 'auto' }}>{counter}</div>}
          </div>
        )}
      </AbsoluteFill>
      {photo && (
        <div style={{ position: 'absolute', top: 72, right: 72, filter: 'drop-shadow(0 2px 12px rgba(0,0,0,0.35))' }}>
          <Logo color={fg} src={logo} corner="right top" />
        </div>
      )}
    </AbsoluteFill>
  );
}

/**
 * En lydbølge tegnet i kode, som bevæger sig stille og roligt: hver streg
 * svinger langsomt (ca. 4 sek. pr. bølge), og de midterste er højest.
 * energy dæmper bevægelsen, fx før og efter stemmen i Listen.
 */
function SoundWave({ color, bars, bar, height, energy = 1 }: { color: string; bars: number; bar: number; height: number; energy?: number }) {
  const t = useCurrentFrame() / REEL_FPS;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: bar, height }}>
      {Array.from({ length: bars }, (_, i) => {
        const envelope = 0.3 + 0.7 * Math.sin((Math.PI * (i + 0.5)) / bars);
        const swing = 0.5 + 0.28 * Math.sin(t * 1.5 + i * 0.7) + 0.22 * Math.sin(t * 0.9 - i * 0.45 + 1.3);
        const level = 0.35 + energy * 0.65 * swing;
        return <div key={i} style={{ width: bar, height: Math.max(bar, height * envelope * level), borderRadius: bar / 2, background: color }} />;
      })}
    </div>
  );
}

// Reelens øverste række: lydbølgen til venstre og S-logoet til højre, på samme
// linje som teksten nedenunder, så alt flugter i ét gitter.
function ReelTop({ color, logo }: { color: string; logo: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <SoundWave color={color} bars={13} bar={10} height={84} />
      <Logo color={color} src={logo} corner="right center" />
    </div>
  );
}

// Instagram dækker bunden af en reel med tekst og knapper; teksten holder sig over.
const REEL_PADDING = '200px 96px 380px';

export function Reel({ layout, headline, lines, photo, photoFocus, logo, backdrop, backdropOpacity }: ReelProps) {
  const split = layout === 'split' && !!photo;
  const fg = split ? BORDEAUX : CREAM;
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
  const zoom = String(interpolate(frame, [0, durationInFrames], [1, 1.08]));
  const text = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: split ? 36 : 48 }}>
      <div style={{ fontFamily: display, fontWeight: 800, fontSize: split ? 80 : 92, lineHeight: 1.08, color: fg, ...headlineWrap, opacity: fade(0), translate: `0 ${rise(0, 40)}px` }}>
        {headline}
      </div>
      {/* Alle linjer ligger i samme felt, så feltet har den højeste linjes
          højde fra første frame. Ellers rykker overskriften, når en linje kommer. */}
      <div style={{ display: 'grid' }}>
        {lines.map((line, i) => (
          <div
            key={i}
            style={{ gridArea: '1 / 1', fontFamily: sans, fontSize: split ? 46 : 52, lineHeight: 1.35, color: fg, textWrap: 'balance', opacity: fade(startOf(i)) * leave(i) * 0.9, translate: `0 ${rise(startOf(i), 16)}px` }}
          >
            {line}
          </div>
        ))}
      </div>
    </div>
  );
  // split: fotoet øverst og alt andet på creme under det.
  if (split) {
    return (
      <AbsoluteFill style={{ background: CREAM }}>
        <div style={{ position: 'absolute', inset: '0 0 56% 0', overflow: 'hidden' }}>
          <Img src={photo} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: objectPosition(photoFocus), scale: zoom }} />
        </div>
        <AbsoluteFill style={{ top: '44%', padding: '64px 96px 380px', gap: 72 }}>
          <ReelTop color={fg} logo={logo} />
          {text}
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ background: BORDEAUX }}>
      {/* Teksten står nederst, så det centrale i fotoet er frit; kun bunden
          (og lidt af toppen, til lydbølgen og logoet) får en fade. */}
      {photo && (
        <AbsoluteFill>
          <Img src={photo} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: objectPosition(photoFocus), scale: zoom }} />
          <AbsoluteFill
            style={{ background: `linear-gradient(to bottom, ${BORDEAUX}99 0%, ${BORDEAUX}00 20%, ${BORDEAUX}00 40%, ${BORDEAUX}c0 64%, ${BORDEAUX}f5 100%)` }}
          />
        </AbsoluteFill>
      )}
      {/* Stort og svagt bag teksten, kun uden foto, som på et billede. */}
      {backdrop && !photo && (
        <Img src={backdrop} style={{ position: 'absolute', right: -120, top: 360, width: 900, height: 900, objectFit: 'contain', opacity: backdropOpacity }} />
      )}
      <AbsoluteFill style={{ padding: REEL_PADDING, justifyContent: 'space-between' }}>
        <ReelTop color={fg} logo={logo} />
        {text}
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

/**
 * "Lyt til et eksempel": et opdigtet uddrag læst op med en af Storvifys
 * stemmer. Lydbølgen bevæger sig, mens stemmen taler, og sætningen, der
 * læses, står under den og skifter i takt. Intet logo (Marc, 14. dec. 2026);
 * mærkaten nederst siger, at det er et eksempel.
 */
export function Listen({ headline, label, lines, audio, seconds }: ListenProps) {
  const frame = useCurrentFrame();
  const fade = (start: number) =>
    interpolate(frame, [start, start + 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const startOf = (line: ListenLine) => LISTEN_DELAY + Math.round(line.at * REEL_FPS);
  const current = [...lines].reverse().find((line) => frame >= startOf(line));
  // Bølgen er rolig før og efter stemmen og vågner, mens den taler.
  const speechEnd = LISTEN_DELAY + Math.ceil(seconds * REEL_FPS);
  const energy = interpolate(frame, [LISTEN_DELAY - 12, LISTEN_DELAY, speechEnd, speechEnd + 15], [0.25, 1, 1, 0.25], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <AbsoluteFill style={{ background: BORDEAUX, padding: REEL_PADDING, justifyContent: 'space-between' }}>
      <Sequence from={LISTEN_DELAY}>
        <Audio src={audio} />
      </Sequence>
      <div style={{ fontFamily: display, fontWeight: 800, fontSize: 80, lineHeight: 1.08, color: CREAM, ...headlineWrap, opacity: fade(0) }}>
        {headline}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 64 }}>
        <SoundWave color={CREAM} bars={23} bar={12} height={168} energy={energy} />
        {/* Fast højde, så bølgen ikke rykker, når sætningen skifter. */}
        <div style={{ height: 330 }}>
          {current && (
            <div key={current.at} style={{ fontFamily: sans, fontSize: 58, lineHeight: 1.35, color: CREAM, textWrap: 'balance', opacity: fade(startOf(current)) * 0.95 }}>
              {current.text}
            </div>
          )}
        </div>
      </div>
      <div style={{ fontFamily: sans, fontSize: 34, color: CREAM, opacity: 0.7 }}>{label}</div>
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
