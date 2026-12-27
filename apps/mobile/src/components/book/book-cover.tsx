import type { BookCoverColor } from '@storvify/shared';
import { Image, View } from 'react-native';
import { Text } from '../ui/text';

// Omslaget som tegning (BookCover i apps/app): bogens farve, titlen og
// Storvifys S i hjørnet. Bruges i overblikket efter interviewet.

// Samme farver som .sv-cover-* i apps/app/src/index.css. En ny farve tilføjes
// begge steder og i BookCoverColorSchema.
export const COVERS = {
  bordeaux: { bg: '#45062a', text: '#fcf6ea', border: 'rgba(0,0,0,0.35)', dots: ['#ff665e', '#fcf6ea'] },
  coral: { bg: '#ff665e', text: '#45062a', border: 'rgba(0,0,0,0.15)', dots: ['#45062a', '#fcf6ea'] },
  cream: { bg: '#efe3cd', text: '#45062a', border: 'rgba(69,6,42,0.25)', dots: ['#ff665e', '#45062a'] },
} satisfies Record<BookCoverColor, { bg: string; text: string; border: string; dots: [string, string] }>;

/* eslint-disable-next-line @typescript-eslint/no-require-imports */
const mark = require('../../../assets/cover-mark.png');

// Bredden, tegningen er lavet i. Andre størrelser skaleres herfra.
const WIDTH = 170;
// Titlens mindste skrift, som på web (FitTitle). Er den stadig for lang, klippes den.
const MIN_FONT = 12;

/** En smal stribe i bogens farve, hvor omslaget vil fylde for meget. */
export function CoverStripe({ cover }: { cover: BookCoverColor }) {
  const { bg, border } = COVERS[cover];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="w-1.5 self-stretch rounded-full"
      style={{ backgroundColor: bg, borderWidth: 1, borderColor: border }}
    />
  );
}

/** Omslaget i overblikket og på bogsiden: bogen midt på en flade. */
export function BookCover({ title, cover }: { title: string; cover: BookCoverColor }) {
  return (
    <View className="h-72 items-center justify-center rounded-box bg-base-200">
      <Cover title={title} cover={cover} />
    </View>
  );
}

/** Selve bogen, så bred som width. Uden titel, hvor den er for lille til at læse. */
export function Cover({ title, cover, width = WIDTH }: { title?: string; cover: BookCoverColor; width?: number }) {
  const color = COVERS[cover];
  const k = width / WIDTH;
  const font = Math.max(MIN_FONT, 24 * k);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width,
        height: 230 * k,
        backgroundColor: color.bg,
        borderLeftWidth: 8 * k,
        borderColor: color.border,
        borderTopLeftRadius: 6 * k,
        borderBottomLeftRadius: 6 * k,
        borderTopRightRadius: 16 * k,
        borderBottomRightRadius: 16 * k,
        paddingHorizontal: 20 * k,
        paddingVertical: 24 * k,
        shadowColor: '#45062a',
        shadowOpacity: 0.35,
        shadowRadius: 20 * k,
        shadowOffset: { width: 0, height: 18 * k },
        elevation: 8 * k,
      }}
    >
      {/* Titlen skrumper, så en lang titel kan stå på omslaget (FitTitle på web). */}
      {title === undefined ? null : (
        <Text
          variant="h1"
          numberOfLines={5}
          adjustsFontSizeToFit
          minimumFontScale={MIN_FONT / font}
          // Et lille omslag er en tegning; titlen står også ved siden af det.
          allowFontScaling={k >= 1}
          // Linjen er lavere end skriften, og iOS klipper ellers accenten på et É.
          style={{ color: color.text, fontSize: font, lineHeight: (font * 26) / 24, paddingTop: font / 4, marginTop: -font / 4 }}
        >
          {title}
        </Text>
      )}
      <View className="mt-auto flex-row items-end justify-between">
        <View style={{ gap: 6 * k }} className="flex-row">
          {color.dots.map((dot) => (
            <View key={dot} style={{ width: 7 * k, height: 7 * k, borderRadius: 4 * k, backgroundColor: dot }} />
          ))}
        </View>
        <Image source={mark} style={{ width: 24 * k, height: 24 * k }} resizeMode="contain" />
      </View>
    </View>
  );
}
