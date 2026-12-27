import { currentSentence } from '@storvify/shared';
import { usePathname } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COVERS } from '../../components/book/book-cover';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { PlayButton } from './controls';
import { usePlayerTheme } from './player-theme';
import { SoundWave } from './sound-wave';
import { useNowPlaying } from './use-now-playing';
import { usePlayer, usePlayerTime } from './use-player';

const MINI_HEIGHT = 76;
const GAP = 12;

/** Luften, en skærm skal have i bunden, så mini-afspilleren ikke dækker det sidste. */
export function usePlayerInset(): number {
  const insets = useSafeAreaInsets();
  const { source } = usePlayer();
  return Math.max(insets.bottom, 16) + (source?.kind === 'book' ? MINI_HEIGHT + GAP : 0);
}

/**
 * Afspilleren, mens arket er lukket: mini-afspilleren på bogsiden og i læseren,
 * og en pille i biblioteket og indstillingerne. Andre skærme har knapper i
 * bunden eller optager, så der vises den ikke, som på web.
 */
export function PlayerDock({ title, onOpen }: { title: string; onOpen: () => void }) {
  const pathname = usePathname();
  const { source } = usePlayer();
  if (!source) return null;
  if (/^\/books\/[^/]+\/read(\/|$)/.test(pathname)) return <MiniPlayer bookId={source.id} onOpen={onOpen} />;
  if (pathname === '/' || pathname.startsWith('/settings')) return <Pill title={title} onOpen={onOpen} />;
  return null;
}

function MiniPlayer({ bookId, onOpen }: { bookId: string; onOpen: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { vars, edge } = usePlayerTheme();
  const { error } = usePlayer();
  const { book, chapterTitle, chapterLabel, lines, words } = useNowPlaying(bookId);
  const cover = COVERS[book?.coverColor ?? 'bordeaux'];
  const sentence = usePlayerTime((time) => currentSentence(lines, words, time));
  const under = error ? t('mobile.player.error') : (lines[sentence]?.text ?? book?.title ?? '');
  return (
    <View
      style={[vars, { bottom: Math.max(insets.bottom, GAP), height: MINI_HEIGHT }]}
      className={`absolute inset-x-2 flex-row md:inset-x-[24px] items-center gap-2 overflow-hidden rounded-[20px] bg-primary pl-2.5 pr-3 ${edge}`}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('player.open', { title: `${chapterLabel}, ${chapterTitle}` })}
        onPress={onOpen}
        className="h-full min-w-0 flex-1 flex-row items-center gap-3 active:opacity-80"
      >
        <View
          className="h-12 w-12 flex-row items-center justify-center gap-1 rounded-[10px] border border-primary-content/20"
          style={{ backgroundColor: cover.bg }}
        >
          {cover.dots.map((dot) => (
            <View key={dot} className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: dot }} />
          ))}
        </View>
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} maxFontSizeMultiplier={1.2} className="font-sans-bold text-primary-content" style={{ fontSize: 17, lineHeight: 23 }}>
            {chapterTitle}
          </Text>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.2} className="text-primary-content/80" style={{ fontSize: 15, lineHeight: 21 }}>
            {under}
          </Text>
        </View>
      </Pressable>
      <PlayButton size={52} />
      <ProgressLine />
    </View>
  );
}

function Pill({ title, onOpen }: { title: string; onOpen: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { vars, colors, edge } = usePlayerTheme();
  const { playing } = usePlayer();
  return (
    <View style={[vars, { bottom: Math.max(insets.bottom, GAP) }]} className="absolute right-3 md:right-[24px]">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('player.open', { title })}
        onPress={onOpen}
        className={`h-14 w-20 items-center justify-center overflow-hidden rounded-box bg-primary active:opacity-90 ${edge}`}
      >
        <SoundWave playing={playing} color={colors.primaryContent} height={24} />
        <ProgressLine />
      </Pressable>
    </View>
  );
}

// Den tynde koral linje: hvor langt man er i kapitlet.
function ProgressLine() {
  const { duration } = usePlayer();
  const percent = usePlayerTime((time) => (duration ? Math.round((time / duration) * 200) / 2 : 0));
  return (
    <View pointerEvents="none" className="absolute inset-x-0 bottom-0 h-[3px] bg-primary-content/20">
      <View className="h-full bg-secondary" style={{ width: `${percent}%` }} />
    </View>
  );
}
