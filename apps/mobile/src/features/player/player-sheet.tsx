import { bookPath, type BookCoverColor } from '@storvify/shared';
import { router, usePathname, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, Easing, Modal, PanResponder, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon, type IconName } from '../../components/icons';
import { COVERS } from '../../components/book/book-cover';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { PlayerPill, Progress, RateButton, Transport } from './controls';
import { stop } from './engine';
import { Lyrics } from './lyrics';
import { usePlayerTheme } from './player-theme';
import { useNowPlaying } from './use-now-playing';
import { usePlayer } from './use-player';
import { useTablet } from '../../lib/tablet';

// Som de andre ark (docs/STYLEGUIDE.md, "Ark og modaler"): det står stille de
// første 16 px, og kun et langt træk lukker.
const SLOP = 16;
const MIN_CLOSE = 120;

/**
 * Den åbne afspiller: et ark over hele skærmen med Lyt og Tekst. Det
 * lukkes med pilen ned, telefonens tilbage eller et træk ned, og lyden spiller
 * videre. "Afslut" stopper lyden.
 */
export function PlayerSheet({ bookId, onClose }: { bookId: string; onClose: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const pathname = usePathname();
  const { height: screen } = useWindowDimensions();
  const { vars, colors } = usePlayerTheme();
  const { chapterIndex, error } = usePlayer();
  const { book, chapterTitle, chapterLabel, voice, lines, words } = useNowPlaying(bookId);
  const tablet = useTablet();
  const [view, setView] = useState<'listen' | 'text'>('listen');
  const [y] = useState(() => new Animated.Value(still ? 0 : screen));

  useEffect(() => {
    Animated.timing(y, { toValue: 0, duration: 420, easing: Easing.bezier(0.32, 0.72, 0, 1), useNativeDriver: true }).start();
  }, [y]);

  const close = useCallback(
    (then?: () => void) => {
      const done = () => {
        onClose();
        then?.();
      };
      if (still) return done();
      Animated.timing(y, { toValue: screen, duration: 260, useNativeDriver: true }).start(done);
    },
    [y, screen, still, onClose],
  );

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy > SLOP && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy - SLOP)),
        onPanResponderRelease: (_, g) => {
          if (g.dy >= Math.max(MIN_CLOSE, screen / 4)) close();
          else Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
        },
        onPanResponderTerminate: () => Animated.spring(y, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [y, screen, close],
  );

  // Lukker arket og går til kapitlerne på bogsiden, som selv ruller derned.
  // Er bogsiden allerede åben (evt. under læseren), gås der tilbage til den.
  function toChapters() {
    if (!book) return;
    const href = `${bookPath(book, 'read')}?chapters=${Date.now()}` as Href;
    const inBook = [book.id, book.code].some((id) => id && pathname.startsWith(`/books/${id}/read`));
    close(() => (inBook ? router.dismissTo(href) : router.push(href)));
  }

  // Ens i Lyt og Tekst. Hastigheden står under knapperne, så de bliver i midten.
  const controls = (
    <>
      <Progress />
      <Transport />
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <RateButton />
        <PlayerPill label={t('player.chapters')} onPress={toChapters}>
          <Icon name="list" size={20} color={colors.primaryContent} />
        </PlayerPill>
      </View>
    </>
  );

  const listen = (
    <>
      <Cover title={book?.title ?? ''} cover={book?.coverColor ?? 'bordeaux'} size={tablet ? Math.min(560, screen * 0.42) : Math.min(300, screen * 0.32)} />
      <View className="gap-1">
        <Text variant="h3" accessibilityRole="header" className="font-sans-bold text-primary-content md:text-[30px] md:leading-[38px]">
          {chapterTitle}
        </Text>
        <View className="flex-row flex-wrap gap-x-3">
          <Text variant="bodySm" className="text-primary-content/80 md:text-[18px]">{chapterLabel}</Text>
          <Text variant="bodySm" className="text-primary-content/80 md:text-[18px]">{voice}</Text>
        </View>
      </View>
      {controls}
    </>
  );
  const lyrics = (
    <>
      <View className="flex-row items-center gap-2 px-6 pt-1 md:pt-[16px]">
        <Icon name="audioLines" size={18} color={colors.accent} />
        <Text variant="bodySm" className="flex-1 text-primary-content/80">{t('player.following')}</Text>
      </View>
      <View className="flex-1">
        <Lyrics key={chapterIndex} lines={lines} words={words} />
        {/* Teksten toner ud foroven og forneden, så en linje ikke klippes midt over. */}
        {tablet ? (
          <View pointerEvents="none" className="absolute inset-0">
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="lyrics-fade" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={colors.primary} stopOpacity={1} />
                  <Stop offset="0.08" stopColor={colors.primary} stopOpacity={0} />
                  <Stop offset="0.82" stopColor={colors.primary} stopOpacity={0} />
                  <Stop offset="1" stopColor={colors.primary} stopOpacity={1} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#lyrics-fade)" />
            </Svg>
          </View>
        ) : null}
      </View>
    </>
  );

  return (
    <Modal
      visible
      transparent
      animationType={still ? 'fade' : 'none'}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => close()}
    >
      <StatusBar style="light" />
      {/* NativeWind læser ikke vars på en Animated.View, så temaet ligger udenom. */}
      <View style={vars} className="flex-1">
        <Animated.View
          accessibilityViewIsModal
          style={{ flex: 1, transform: [{ translateY: y }], paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 16) }}
          className="bg-primary"
        >
          <View {...pan.panHandlers}>
            <View className="items-center pt-2 md:hidden">
              <View className="h-1.5 w-10 rounded-full bg-primary-content/35" />
            </View>
            <View className="flex-row items-center gap-2 px-3 py-1 md:px-[24px] md:py-[12px]">
              {/* Siderne er lige brede, så titlen står i midten. */}
              <View className="flex-1 items-start">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('player.close')}
                  onPress={() => close()}
                  className="h-[52px] w-[52px] items-center justify-center rounded-full active:bg-primary-content/10"
                >
                  <Icon name="chevronDown" size={28} color={colors.primaryContent} />
                </Pressable>
              </View>
              <View className="shrink items-center" style={{ maxWidth: '50%' }}>
                <Text variant="label" maxFontSizeMultiplier={1.2} numberOfLines={1} className="text-primary-content/80">
                  {t('player.playingFrom')}
                </Text>
                <Text numberOfLines={1} maxFontSizeMultiplier={1.3} className="font-sans-bold text-primary-content">
                  {book?.title}
                </Text>
              </View>
              <View className="flex-1 items-end">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('player.stop')}
                  onPress={() => close(stop)}
                  className="min-h-12 justify-center rounded-field bg-primary-content/10 px-4 active:bg-primary-content/20"
                >
                  <Text numberOfLines={1} maxFontSizeMultiplier={1.2} className="font-sans-medium text-primary-content">
                    {t('player.end')}
                  </Text>
                </Pressable>
              </View>
            </View>
            <View accessibilityRole="tablist" accessibilityLabel={t('player.views')} className="items-center pb-2 pt-1 md:pb-[16px]">
              <View className="flex-row gap-1 rounded-field bg-primary-content/10 p-1">
                <Tab icon="headphones" label={t('player.listen')} active={view === 'listen'} onPress={() => setView('listen')} />
                <Tab icon="text" label={t('player.text')} active={view === 'text'} onPress={() => setView('text')} />
              </View>
            </View>
          </View>

          {error ? (
            <Text accessibilityRole="alert" className="px-6 py-2 text-center text-primary-content">
              {t('mobile.player.error')}
            </Text>
          ) : null}

          {view === 'listen' ? (
            <View {...pan.panHandlers} className="w-full max-w-[560px] flex-1 self-center md:max-w-[602px]">
              <Fitted>{listen}</Fitted>
            </View>
          ) : (
            <View className="w-full max-w-[560px] flex-1 self-center md:max-w-[768px]">
              {lyrics}
              <View className="gap-3 px-6 pt-2">{controls}</View>
            </View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

// Er der plads til det hele, kan man trække arket ned overalt. Med stor tekst
// ruller indholdet i stedet, og så trækkes der i toppen.
function Fitted({ children }: { children: ReactNode }) {
  const [room, setRoom] = useState(0);
  const [content, setContent] = useState(0);
  return (
    <ScrollView
      scrollEnabled={content > room + 1}
      onLayout={(event) => setRoom(event.nativeEvent.layout.height)}
      onContentSizeChange={(_, height) => setContent(height)}
      contentContainerStyle={{ flexGrow: 1 }}
      contentContainerClassName="justify-center gap-5 px-6 py-2 md:gap-[28px]"
    >
      {children}
    </ScrollView>
  );
}

function Tab({ icon, label, active, onPress }: { icon: IconName; label: string; active: boolean; onPress: () => void }) {
  const { colors } = usePlayerTheme();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className={`min-h-12 flex-row items-center gap-2 rounded-field px-6 ${active ? 'bg-primary-content' : 'active:bg-primary-content/10'}`}
    >
      <Icon name={icon} size={20} color={active ? colors.primary : colors.primaryContent} />
      <Text style={{ color: active ? colors.primary : colors.primaryContent }} className="font-sans-bold">
        {label}
      </Text>
    </Pressable>
  );
}

// Omslaget har bogens egen farve og er en tegning, så titlen følger ikke tekststørrelsen.
function Cover({ title, cover, size }: { title: string; cover: BookCoverColor; size: number }) {
  const color = COVERS[cover];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, backgroundColor: color.bg }}
      className="justify-between self-center rounded-box border border-primary-content/20 p-6"
    >
      <View className="flex-row gap-1.5">
        {color.dots.map((dot) => (
          <View key={dot} className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: dot }} />
        ))}
      </View>
      <Text
        variant="h1"
        allowFontScaling={false}
        numberOfLines={4}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
        style={{ color: color.text, fontSize: size * 0.1, lineHeight: size * 0.114 }}
      >
        {title}
      </Text>
    </View>
  );
}
