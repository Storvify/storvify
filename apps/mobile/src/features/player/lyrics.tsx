import { currentSentence, sentenceStart, type ChapterWord, type Sentence } from '@storvify/shared';
import { memo, useEffect, useMemo, useRef } from 'react';
import { Pressable, ScrollView, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { Text } from '../../components/ui/text';
import { useTheme } from '../../lib/theme';
import { seek } from './engine';
import { usePlayerTime } from './use-player';
import { useTablet } from '../../lib/tablet';

// Sætningerne som lyrics: læste og kommende står dæmpet, og i den aktuelle
// lyser ordene op ét ad gangen, når de siges. Et tryk på en sætning springer
// lyden derhen. Læste sætninger er store og fede, fordi cream/50 på bordeaux
// kun består som stor tekst (4,46:1). Giv den kapitlet som key: linjernes
// placering måles én gang pr. kapitel.
export function Lyrics({ lines, words }: { lines: Sentence[]; words: ChapterWord[] }) {
  const still = useReducedMotion();
  const { height: screen } = useWindowDimensions();
  const sentence = usePlayerTime((time) => currentSentence(lines, words, time));
  const scroll = useRef<ScrollViewInstance>(null);
  const height = useRef(0);
  const places = useRef<{ y: number; height: number }[]>([]);
  // Første gang springer teksten på plads; derefter glider den.
  const placed = useRef(false);
  const current = useRef(sentence);

  function follow(animated: boolean) {
    const place = places.current[current.current];
    if (!place || !height.current) return;
    placed.current = true;
    scroll.current?.scrollTo({ y: Math.max(0, place.y - (height.current - place.height) / 2), animated });
  }

  useEffect(() => {
    current.current = sentence;
    follow(placed.current && !still);
  }, [sentence, still]);

  return (
    <ScrollView
      ref={scroll}
      onLayout={(event) => {
        height.current = event.nativeEvent.layout.height;
        follow(false);
      }}
      // Når linjerne er lagt (igen), fx ved et nyt kapitel eller større tekst.
      onContentSizeChange={() => follow(false)}
      showsVerticalScrollIndicator={false}
      className="flex-1"
      contentContainerClassName="gap-1.5 px-6"
      // Luft, så den første og den sidste sætning også kan stå i midten.
      contentContainerStyle={{ paddingVertical: screen * 0.3 }}
    >
      {lines.map((line, index) => (
        <Line
          key={`${line.paragraphId}-${line.from}`}
          line={line}
          words={words}
          place={index === sentence ? 'now' : index < sentence ? 'read' : 'coming'}
          onPlaced={(place) => {
            places.current[index] = place;
            if (index === current.current && !placed.current) follow(false);
          }}
        />
      ))}
    </ScrollView>
  );
}

const tone = {
  now: 'text-primary-content',
  read: 'text-primary-content/50',
  coming: 'text-primary-content/[0.62]',
} as const;

const Line = memo(
  function Line({
    line,
    words,
    place,
    onPlaced,
  }: {
    line: Sentence;
    words: ChapterWord[];
    place: keyof typeof tone;
    onPlaced: (place: { y: number; height: number }) => void;
  }) {
    const { textScale } = useTheme();
    const size = useTablet() ? 34 : 26;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: place === 'now' }}
        onPress={() => {
          const start = sentenceStart(line, words);
          if (start !== null) seek(start);
        }}
        onLayout={(event) => onPlaced(event.nativeEvent.layout)}
        className="rounded-lg py-1.5 active:opacity-70"
      >
        <Text className={`font-sans-bold ${tone[place]}`} style={{ fontSize: size * textScale, lineHeight: Math.round(size * 1.3) * textScale }}>
          {place === 'now' ? <SpokenWords line={line} words={words} /> : line.text}
        </Text>
      </Pressable>
    );
  },
  (a, b) => a.line === b.line && a.words === b.words && a.place === b.place,
);

// Den aktuelle sætning ord for ord. Mellemrum og tegn mellem ordene står som i
// teksten, så sætningen ser ens ud, før og mens den læses.
function SpokenWords({ line, words }: { line: Sentence; words: ChapterWord[] }) {
  const inLine = useMemo(
    () => words.filter((w) => w.paragraphId === line.paragraphId && w.from >= line.from && w.from < line.to),
    [line, words],
  );
  // Ordene står i tidsorden, så det sidste, der er begyndt, er antallet minus 1.
  const spoken = usePlayerTime((time) => inLine.filter((w) => time >= w.start).length - 1);
  if (inLine.length === 0) return line.text;
  // Ét stykke læst og ét stykke tilbage er nok, for ordene i hvert har samme farve.
  const split = spoken < 0 ? 0 : inLine[spoken]!.to - line.from;
  return (
    <>
      {line.text.slice(0, split)}
      <Text className="font-sans-bold text-primary-content/50" style={{ fontSize: undefined, lineHeight: undefined }}>
        {line.text.slice(split)}
      </Text>
    </>
  );
}
