import type { SampleWord } from '@storvify/shared';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Text } from '../../components/ui/text';
import { useTheme } from '../../lib/theme';
import { usePlayer, usePlayerTime } from '../player';

const SIZE = 'text-[20px] leading-[34px]';
const FADE = 96;

/**
 * Begyndelsen af kapitel 1, der følger oplæsningen (ReadAlong i webbens
 * sample.tsx): læste ord står fuldt, det aktuelle har en mint markering, og de
 * kommende er dæmpede. Før afspilning, og når den er hørt til ende, står alt
 * fuldt. Teksten er kun begyndelsen (teaserText) og toner ud mod købet.
 */
export function ReadAlong({ text, words, clipId }: { text: string; words: SampleWord[]; clipId: string }) {
  const { colors } = useTheme();
  const { source, playing } = usePlayer();
  const mine = source?.kind === 'clip' && source.id === clipId;
  // Nummeret på det ord, der siges. words.length: alt står fuldt.
  const current = usePlayerTime((time) => {
    if (!mine || (time === 0 && !playing)) return words.length;
    const index = words.findIndex((word) => time < word.end);
    return index === -1 ? words.length : index;
  });
  const now = words[current];

  const paragraphs: { start: number; end: number }[] = [];
  let from = 0;
  for (const part of text.split('\n\n')) {
    paragraphs.push({ start: from, end: from + part.length });
    from += part.length + 2;
  }

  return (
    <View className="gap-4">
      {paragraphs.map(({ start, end }) => (
        <Paragraph key={start} text={text} start={start} end={end} now={now} />
      ))}
      <View pointerEvents="none" className="absolute inset-x-0 bottom-0" style={{ height: FADE }}>
        <Svg width="100%" height={FADE}>
          <Defs>
            <LinearGradient id="sample-fade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.base100} stopOpacity={0} />
              <Stop offset="1" stopColor={colors.base100} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height={FADE} fill="url(#sample-fade)" />
        </Svg>
      </View>
    </View>
  );
}

// Afsnittet i højst tre stykker: læst, ordet nu og resten. Ordenes placering
// gælder hele teksten, så de klippes til afsnittet.
function Paragraph({ text, start, end, now }: { text: string; start: number; end: number; now?: SampleWord }) {
  const { highContrast } = useTheme();
  if (!now) return <Text className={SIZE}>{text.slice(start, end)}</Text>;
  const clip = (at: number) => Math.min(end, Math.max(start, at));
  const a = clip(now.from);
  const b = clip(now.to);
  return (
    <Text className={SIZE}>
      {text.slice(start, a)}
      {b > a ? <Text className={`${SIZE} bg-accent text-accent-content`}>{text.slice(a, b)}</Text> : null}
      {end > b ? (
        <Text className={`${SIZE} ${highContrast ? 'text-base-content/90' : 'text-base-content/70'}`}>{text.slice(b, end)}</Text>
      ) : null}
    </Text>
  );
}
