import { loadFont as loadDmSans } from '@remotion/google-fonts/DMSans';
import { loadFont as loadNunito } from '@remotion/google-fonts/Nunito';
import { AbsoluteFill, Composition, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

// Grafik til vores opslag, renderet af workeren (render.ts). Storvifys farver
// og skrifter som på landingen: bordeaux, creme og koral, Nunito og DM Sans.

const { fontFamily: display } = loadNunito('normal', { weights: ['800'], subsets: ['latin', 'latin-ext'] });
const { fontFamily: sans } = loadDmSans('normal', { weights: ['400', '500'], subsets: ['latin', 'latin-ext'] });

const BORDEAUX = '#45062a';
const CREAM = '#fcf6ea';
const CORAL = '#ff665e';

export interface SlideProps extends Record<string, unknown> {
  headline: string;
  body: string;
  // Fx "2/5" på en carousel. Tom for et enkelt billede.
  counter: string;
  // Creme baggrund på hver anden slide, så en carousel har rytme.
  light: boolean;
}

export interface ReelProps extends Record<string, unknown> {
  headline: string;
  lines: string[];
}

export const REEL_FPS = 30;
// Overskriften alene, så hver linje, så en slutning med logoet.
const INTRO = 2 * REEL_FPS;
const PER_LINE = 3 * REEL_FPS;
const OUTRO = 2 * REEL_FPS;

export function reelFrames(lines: number): number {
  return INTRO + lines * PER_LINE + OUTRO;
}

function Logo({ color }: { color: string }) {
  return <div style={{ fontFamily: display, fontWeight: 800, fontSize: 44, color, letterSpacing: -0.5 }}>Storvify</div>;
}

export function Slide({ headline, body, counter, light }: SlideProps) {
  const bg = light ? CREAM : BORDEAUX;
  const fg = light ? BORDEAUX : CREAM;
  return (
    <AbsoluteFill style={{ background: bg, padding: 96, justifyContent: 'space-between' }}>
      <div style={{ width: 96, height: 10, borderRadius: 5, background: CORAL }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 40 }}>
        <div style={{ fontFamily: display, fontWeight: 800, fontSize: 84, lineHeight: 1.08, color: fg }}>{headline}</div>
        {body && <div style={{ fontFamily: sans, fontSize: 44, lineHeight: 1.4, color: fg, opacity: 0.88 }}>{body}</div>}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <Logo color={fg} />
        {counter && <div style={{ fontFamily: sans, fontSize: 32, color: fg, opacity: 0.7 }}>{counter}</div>}
      </div>
    </AbsoluteFill>
  );
}

export function Reel({ headline, lines }: ReelProps) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const fade = (start: number) =>
    interpolate(frame, [start, start + 12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const rise = (start: number) =>
    interpolate(frame, [start, start + 18], [40, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const outroStart = durationInFrames - OUTRO;
  return (
    <AbsoluteFill style={{ background: BORDEAUX, padding: '200px 96px', justifyContent: 'center', gap: 56 }}>
      <div style={{ fontFamily: display, fontWeight: 800, fontSize: 96, lineHeight: 1.08, color: CREAM, opacity: fade(0), translate: `0 ${rise(0)}px` }}>
        {headline}
      </div>
      {lines.map((line, i) => {
        const start = INTRO + i * PER_LINE;
        return (
          <div key={i} style={{ fontFamily: sans, fontSize: 54, lineHeight: 1.35, color: CREAM, opacity: fade(start) * 0.92, translate: `0 ${rise(start)}px` }}>
            {line}
          </div>
        );
      })}
      <div style={{ position: 'absolute', left: 96, bottom: 200, display: 'flex', alignItems: 'center', gap: 24, opacity: fade(outroStart) }}>
        <div style={{ width: 72, height: 10, borderRadius: 5, background: CORAL }} />
        <Logo color={CREAM} />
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
        defaultProps={{ headline: 'Storvify', body: '', counter: '', light: false }}
      />
      <Composition
        id="Reel"
        component={Reel}
        width={1080}
        height={1920}
        fps={REEL_FPS}
        durationInFrames={reelFrames(1)}
        defaultProps={{ headline: 'Storvify', lines: [''] }}
        calculateMetadata={({ props }) => ({ durationInFrames: reelFrames(props.lines.length) })}
      />
    </>
  );
}
