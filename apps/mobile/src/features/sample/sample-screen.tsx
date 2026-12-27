import { queryKeys, useBook, useBookSample, useRequestSampleVoice } from '@storvify/api-client';
import { bookPath, formatPrice, STOCK_VOICES, type Book, type BookSample, type SampleVoice } from '@storvify/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Redirect, router, Stack, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookCover } from '../../components/book/book-cover';
import { Icon } from '../../components/icons';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Loading } from '../../components/ui/loading';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { HelpButton } from '../answers/help-sheet';
import { ReportTextLink } from '../review/report-text';
import { OwnVoice, RedoOwnVoice } from '../voice/own-voice';
import { RecordVoice, type RecordReason } from '../voice/record-voice';
import { clipId, Dock, DockAction, SamplePlayer } from './dock';
import { ReadAlong } from './read-along';
import { SampleGuide } from './sample-guide';
import { Unlock } from './unlock';
import { useBuy } from './use-buy';
import { usePageGutter } from '../../lib/tablet';

/**
 * Smagsprøven og købet (webbens pages/book/sample.tsx på mobilbredde):
 * begyndelsen af kapitel 1 læses og høres, stemmen vælges, og bogen købes
 * (features/buy). Er der et køb, der venter på webhooken, går skærmen til
 * overblikket, hvor takken står.
 */
export function SampleScreen({ id }: { id: string }) {
  const { data: book, isPending } = useBook(id);
  const sample = useBookSample(id);
  const queryClient = useQueryClient();
  const paid = sample.data?.paid ?? false;
  // Stripe har betalingen, men webhooken er ikke kommet: skærmen venter i
  // stedet for at vise købet igen, også når bogen åbnes fra biblioteket.
  // waited holder tak-skærmen fremme, når bogen så bliver betalt.
  const pending = sample.data?.paymentPending ?? false;
  const [waited, setWaited] = useState(false);
  if (pending && !waited) setWaited(true);

  // Når webhooken har markeret bogen betalt, skifter bogens trin.
  useEffect(() => {
    if (paid) void queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
  }, [paid, id, queryClient]);

  if (isPending || sample.isPending) return <Loading />;
  // Kun uden data: et kald, der fejler undervejs, smider ikke brugeren ud.
  if (!book) return <Redirect href="/" />;
  // Kapitel 1 skrives endnu: bogens indgang viser, hvor langt den er.
  if (!sample.data) return <SampleMissing id={id} book={book} />;
  // Købt: takken står oven på overblikket (PaidSheet), som venter på
  // webhooken og bagefter viser skrivningen. Ingen skærm for sig.
  if (pending || (paid && waited)) {
    return <Redirect href={`${bookPath(id, 'story')}?paid=1` as Href} />;
  }
  return <Listen id={id} book={book} sample={sample.data} />;
}

// Er bogen stadig på smagsprøven, ville indgangen sende hertil igen i ring, så
// her kan der prøves igen.
function SampleMissing({ id, book }: { id: string; book: Book }) {
  const { t } = useI18n();
  const { refetch, isRefetching } = useBookSample(id);
  if (book.progress.stage !== 'sample' || book.progress.actor === 'storvify') {
    return <Redirect href={bookPath(id) as Href} />;
  }
  return (
    <View className="flex-1 bg-base-100">
      <TopBar />
      <View className="gap-4 px-4 pt-4">
        <Alert message={t('mobile.sample.loadError')} />
        <Button label={t('sample.retry')} loading={isRefetching} onPress={() => void refetch()} />
      </View>
    </View>
  );
}

function TopBar({ onHelp }: { onHelp?: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top }} className="flex-row items-center justify-between px-2 pb-1">
      <Pressable
        accessibilityRole="button"
        onPress={() => router.dismissTo('/')}
        className="min-h-12 shrink flex-row items-center gap-1 rounded-field pl-2 pr-4 active:bg-base-200"
      >
        <Icon name="chevronLeft" size={24} />
        <Text className="shrink font-sans-medium">{t('nav.toLibrary')}</Text>
      </Pressable>
      {onHelp ? <HelpButton label={t('sampleGuide.open')} onPress={onHelp} /> : null}
    </View>
  );
}

// ready: bogen er betalt, og stemmen er valgt. En gavebog er betalt på
// forhånd, så den viser stemmevalget uden pris, til stemmen er valgt.
function Listen({ id, book, sample }: { id: string; book: Book; sample: BookSample }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const gutter = usePageGutter(768);
  const [guide, setGuide] = useState(false);
  const [record, setRecord] = useState<RecordReason | null>(null);
  const closeRecord = useCallback(() => setRecord(null), []);
  const ready = book.progress.stage !== 'sample';

  // Egen stemme er valgt fra start, når den kan høres. Ellers Ida, så der
  // altid er noget at lytte til.
  const ownFailed = sample.tracks.some((item) => item.voice === 'own' && item.status === 'failed');
  const [voice, setVoice] = useState<SampleVoice>(sample.voices.includes('own') && !ownFailed ? 'own' : 'ida');
  const request = useRequestSampleVoice(id);
  const track = sample.tracks.find((item) => item.voice === voice);
  // Egen stemme kan først høres, når der er en stemmeprøve.
  const available = sample.voices.includes(voice);
  // Og købes med, når oplæsningen med den ikke er fejlet.
  const usable = available && !(voice === 'own' && track?.status === 'failed');
  const failed = available && (track?.status === 'failed' || request.isError);
  // En gavebog er betalt; den åbnes, når stemmen er valgt.
  const gift = sample.paid;
  const price = sample.price ? formatPrice(sample.price, book.locale) : null;
  const buy = useBuy(id, voice, gift);
  const message = buy.error ? t(buy.error) : !ready && available && !usable ? t('sample.ownBroken') : null;

  // Den valgte stemme bestilles, første gang den vælges og kan laves.
  const requested = useRef(new Set<SampleVoice>());
  const { mutate: requestVoice } = request;
  useEffect(() => {
    if (!available || track || requested.current.has(voice)) return;
    requested.current.add(voice);
    requestVoice(voice);
  }, [available, track, voice, requestVoice]);

  function choose(next: SampleVoice) {
    setVoice(next);
    request.reset();
  }

  if (record) {
    return (
      <>
        {/* Et strejf fra kanten må ikke lukke skærmen midt i oplæsningen. */}
        <Stack.Screen options={{ gestureEnabled: false }} />
        <RecordVoice
          bookId={id}
          reason={record}
          onBack={closeRecord}
          onSaved={() => {
            closeRecord();
            void queryClient.invalidateQueries({ queryKey: queryKeys.books.sample(id) });
          }}
        />
      </>
    );
  }

  return (
    <View className="flex-1 bg-base-100">
      <Stack.Screen options={{ gestureEnabled: true }} />
      <TopBar onHelp={() => setGuide(true)} />
      <ScrollView className="flex-1" contentContainerClassName="gap-8 px-4 pb-10 pt-3" contentContainerStyle={gutter}>
        <View className="gap-2">
          <Text variant="h1" accessibilityRole="header">
            {t('sample.title')}
          </Text>
          <Text muted>{t('sample.lead')}</Text>
        </View>

        <View className="gap-5">
          <BookCover title={book.title} cover={book.coverColor} />
          <View className="gap-5 rounded-box border border-base-300 bg-base-200 p-5">
            <VoicePicker
              // Før købet kan egen stemme altid vælges og gøres klar her.
              voices={ready ? sample.voices : [...STOCK_VOICES, 'own']}
              ownUnlocked={sample.voices.includes('own')}
              value={voice}
              onChange={choose}
            />
            {available ? null : (
              <>
                <Divider />
                <OwnVoice bookId={id} onRecord={(issue) => setRecord({ issue })} />
              </>
            )}
            {/* Smagsprøven med egen stemme er testen: lyder den forkert, læses der op igen. */}
            {!ready && voice === 'own' && track?.status === 'ready' ? (
              <>
                <Divider />
                <RedoOwnVoice onRecord={() => setRecord({ redo: true })} />
              </>
            ) : null}
            {failed ? (
              <>
                <Divider />
                <VoiceFailed
                  retrying={request.isPending}
                  onRetry={() => requestVoice(voice)}
                  onFallback={voice === 'own' ? () => choose('ida') : undefined}
                />
              </>
            ) : null}
          </View>
        </View>

        <View className="gap-3">
          <Text variant="label" muted>
            {t('sample.chapter')}
          </Text>
          <Text variant="h1" accessibilityRole="header" className="text-[26px] leading-[33px]">
            {sample.chapterTitle}
          </Text>
          <ReadAlong text={sample.text} words={track?.words ?? []} clipId={clipId(id, voice)} />
          {/* Kun de afsnit, smagsprøven viser begyndelsen af. */}
          <ReportTextLink bookId={id} index={0} shown={(p) => sample.text.includes(p.text.trim().slice(0, 30))} />
        </View>
        {ready ? null : <Unlock gift={gift} price={price} pages={sample.pages} />}
      </ScrollView>

      <Dock message={message}>
        <SamplePlayer
          key={voice}
          bookId={id}
          bookTitle={book.title}
          voice={voice}
          track={track}
          chapterTitle={sample.chapterTitle}
          note={!available ? t('sample.ownFirst') : failed ? t('sample.failed') : undefined}
        />
        {ready ? (
          <DockAction label={t('sample.open')} onPress={() => router.replace(bookPath(id) as Href)} />
        ) : (
          <DockAction
            label={t(gift ? 'sample.open' : price ? 'sample.buyShort' : 'sample.buyNoPrice', { price: price ?? '' })}
            loading={buy.busy}
            disabled={!usable}
            onPress={buy.submit}
          />
        )}
      </Dock>
      {guide ? <SampleGuide onClose={() => setGuide(false)} /> : null}
    </View>
  );
}

const Divider = () => <View className="h-px bg-base-300" />;

function VoicePicker({
  voices,
  ownUnlocked,
  value,
  onChange,
}: {
  voices: readonly SampleVoice[];
  ownUnlocked: boolean;
  value: SampleVoice;
  onChange: (voice: SampleVoice) => void;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="font-sans-bold">
        {t('sample.voiceTitle')}
      </Text>
      <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
        {voices.map((item) => {
          const on = item === value;
          return (
            <Pressable
              key={item}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => onChange(item)}
              className={`min-h-12 flex-row items-center gap-2 rounded-full px-5 active:opacity-80 ${on ? 'bg-primary' : 'bg-base-100'}`}
            >
              {/* Låsen viser, at egen stemme skal låses op med samtykke og en prøve. */}
              {item === 'own' ? (
                <Icon
                  name={ownUnlocked ? 'mic' : 'lock'}
                  size={20}
                  color={on ? colors.primaryContent : colors.baseContent}
                />
              ) : null}
              <Text className={`font-sans-medium ${on ? 'text-primary-content' : 'text-base-content'}`}>
                {t(`sample.voices.${item}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// Den valgte stemme kunne ikke laves. For egen stemme er Ida vejen videre;
// at prøve igen er sekundært.
function VoiceFailed({
  retrying,
  onRetry,
  onFallback,
}: {
  retrying: boolean;
  onRetry: () => void;
  onFallback?: () => void;
}) {
  const { t } = useI18n();
  return (
    <View className="gap-3">
      <Alert message={t(onFallback ? 'sample.ownFailed' : 'sample.failed')} />
      {onFallback ? <Button label={t('sample.listenIda')} disabled={retrying} onPress={onFallback} /> : null}
      <Button variant={onFallback ? 'ghost' : 'primary'} label={t('sample.retry')} loading={retrying} onPress={onRetry} />
    </View>
  );
}
