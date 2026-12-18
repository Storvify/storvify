import { queryKeys, useApiClient } from '@storvify/api-client';
import type { BookSample, SampleTrack, SampleVoice } from '@storvify/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/icons';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme, varsFor } from '../../lib/theme';
import { Progress, SoundWave, stop, useIsRecording, usePlayerTheme } from '../player';
import { useClip } from '../voice/use-clip';
import { Loader } from '../../components/ui/loader';

// Købsbjælken (sv-bar på web): bordeaux i lys, som afspilleren, og i mørk den
// mørke temas egen flade (base-200) med dens tekst i stedet for lys bordeaux.
function useBarTheme() {
  const player = usePlayerTheme();
  const { scheme, colors } = useTheme();
  const dark = useMemo(() => {
    if (scheme === 'light') return null;
    const bar = { ...colors, primary: colors.base200, primaryContent: colors.baseContent };
    return { vars: varsFor(bar), colors: bar };
  }, [scheme, colors]);
  return dark ?? player;
}

export const clipId = (bookId: string, voice: SampleVoice) => `sample:${bookId}:${voice}`;

/**
 * Den faste bund med afspilleren og købet (Dock og Player i webbens
 * sample.tsx), så købet altid kan ses. På web står de på én linje; her får
 * købet sin egen, så begge er store nok at ramme. Beskeden (fejl, eller
 * hvorfor købet er spærret) står tættest på knappen.
 */
export function Dock({ message, note, children }: { message: string | null; note?: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { vars } = useBarTheme();
  return (
    <View style={[vars, { paddingBottom: Math.max(insets.bottom, 12) }]} className="gap-3 bg-primary px-4 pt-3">
      {children}
      {message ? (
        <Text variant="bodySm" accessibilityRole="alert" className="text-center text-primary-content">
          {message}
        </Text>
      ) : note ? (
        <Text variant="bodySm" className="text-center text-primary-content/80">
          {note}
        </Text>
      ) : null}
    </View>
  );
}

/** Handlingen i bunden: "Køb for 499 kr." eller "Åbn bogen". */
export function DockAction({
  label,
  onPress,
  loading = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: loading }}
      disabled={off}
      onPress={onPress}
      className={`min-h-14 flex-row items-center justify-center gap-2 rounded-field px-6 active:opacity-85 ${off ? 'bg-primary-content/15' : 'bg-secondary'}`}
    >
      {loading ? <Loader size={20} label={false} /> : null}
      <Text className={`font-sans-bold ${off ? 'text-primary-content/60' : 'text-secondary-content'}`}>{label}</Text>
    </Pressable>
  );
}

/**
 * Afspilleren i bunden. note står i stedet for afspilningen, når den valgte
 * stemme ikke kan høres (ikke klar eller fejlet); uden lyd og uden note er
 * oplæsningen ved at blive lavet.
 */
export function SamplePlayer({
  bookId,
  bookTitle,
  voice,
  track,
  chapterTitle,
  note,
}: {
  bookId: string;
  bookTitle: string;
  voice: SampleVoice;
  track: SampleTrack | undefined;
  chapterTitle: string;
  note?: string;
}) {
  const { t } = useI18n();
  const { colors } = useBarTheme();
  const recording = useIsRecording();
  const api = useApiClient();
  const queryClient = useQueryClient();
  const ready = !note && track?.status === 'ready' && track.url !== null;
  const { mine, playing, loading, error, press } = useClip({
    id: clipId(bookId, voice),
    title: chapterTitle,
    artist: bookTitle,
    // fresh: den signerede url er udløbet, så smagsprøven hentes igen.
    load: async (fresh) => {
      const queryKey = queryKeys.books.sample(bookId);
      const cached = fresh ? undefined : queryClient.getQueryData<BookSample>(queryKey);
      const sample = cached ?? (await queryClient.fetchQuery<BookSample>({ queryKey, queryFn: () => api.books.sample(bookId) }));
      const found = sample.tracks.find((item) => item.voice === voice);
      if (!found?.url) throw new Error('The sample has no audio');
      return { url: found.url, durationMs: found.durationMs };
    },
  });

  // Laves oplæsningen om, er det gamle klip ikke længere det rigtige.
  useEffect(() => {
    if (mine && !ready) stop();
  }, [mine, ready]);

  const title = (
    <View className="flex-row gap-3">
      <Text className="font-sans-bold text-primary-content">{t('sample.nowPlaying')}</Text>
      <Text numberOfLines={1} className="min-w-0 flex-1 text-primary-content">
        {chapterTitle}
      </Text>
    </View>
  );

  if (!ready) {
    return (
      <View accessibilityLiveRegion="polite" className="flex-row items-center gap-4">
        <View className="h-14 w-14 items-center justify-center rounded-full bg-primary-content/15">
          {note ? (
            <Icon name="play" size={24} color={`${colors.primaryContent}99`} />
          ) : (
            <SoundWave playing color={colors.primaryContent} height={20} />
          )}
        </View>
        <View className="min-w-0 flex-1 gap-0.5">
          {title}
          <Text variant="bodySm" className="text-primary-content/80">
            {note ?? t('sample.making')}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View className="gap-1">
      {/* Tidslinjen hører til det, der spilles, så den kommer frem ved afspil.
          Den står øverst, så knapperne bliver, hvor de er. */}
      {mine ? <Progress /> : null}
      <View className="flex-row items-center gap-4">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(playing ? 'sample.pause' : 'sample.play')}
          accessibilityState={{ busy: loading, disabled: recording }}
          disabled={recording}
          onPress={press}
          className="h-14 w-14 items-center justify-center rounded-full bg-primary-content active:opacity-85"
        >
          {playing && loading ? (
            <Loader size={24} label={false} />
          ) : (
            <Icon name={playing ? 'pause' : 'play'} size={24} color={colors.primary} />
          )}
        </Pressable>
        <View className="min-w-0 flex-1">
          {title}
          {error ? (
            <Text variant="bodySm" accessibilityRole="alert" className="text-primary-content/80">
              {t('mobile.player.error')}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}
