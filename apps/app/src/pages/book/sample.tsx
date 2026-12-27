import {
  useBook,
  useBookSample,
  useChooseOwnVoice,
  useChooseTextOnly,
  useRequestSampleVoice,
} from '@storvify/api-client';
import {
  clock,
  formatPrice,
  spokenClock,
  STOCK_VOICES,
  type BookCoverColor,
  type BookSample,
  type SampleTrack,
  type SampleVoice,
  type SampleWord,
} from '@storvify/shared';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { preconnect } from 'react-dom';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { FormError } from '../../components/ui/form-error';
import { FlowBackBar, STORY_WIDTH } from '../../components/book/flow';
import { OwnVoice, RedoOwnVoice } from '../../components/book/own-voice';
import { ReportTextLink } from '../../components/book/report-text';
import { SampleGuide } from '../../components/book/sample-guide';
import {
  CircleCheckIcon,
  HeadphonesIcon,
  HelpIcon,
  InfinityIcon,
  LockIcon,
  MicIcon,
  PauseIcon,
  PlayIcon,
  UsersIcon,
} from '../../components/icons';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n, type Key } from '../../i18n/i18n';
import { BookCover, CoverBook } from '../../components/book/book-cover';
import { audioSrc } from '../../lib/audio-src';
import { bookPath } from '../../lib/paths';

// Smagsprøven og købet (designet "Smagsprøve og køb"): omslaget og
// stemmevalget til venstre, teksten læst med og lås-op-boksen til højre.
// Afspilleren og købet står i en fast bund, så købet altid kan ses.
// Stemmen vælges ved afspilleren: Ida, Mads eller brugerens egen (standard,
// når den findes), som kræver samtykke og en stemmeprøve
// (components/book/own-voice.tsx). Valget gemmes ved købet. Lyden laves
// først, når en stemme vælges. Kommer brugeren tilbage fra Stripe (?paid=1),
// går siden videre til overblikket, hvor takken venter på webhooken.
export function Sample() {
  const { id = '' } = useParams();
  const { t } = useI18n();
  const [params] = useSearchParams();
  const { data: book, isPending, error } = useBook(id);
  const sample = useBookSample(id);
  // Åbnes bogen igen, mens Stripe har betalingen, men webhooken ikke er
  // kommet, venter man som efter Stripe i stedet for at se købet igen.
  const pending = sample.data?.paymentPending ?? false;
  const returned = params.get('paid') === '1' || pending;
  const paid = sample.data?.paid ?? false;
  const [guide, setGuide] = useState(false);

  // Tilbage fra Stripe: takken står oven på overblikket (PaidDialog), som
  // venter på webhooken og bagefter viser skrivningen. Ingen side for sig.
  if (returned) return <Navigate to={`${bookPath(id, 'story')}?paid=1`} replace />;
  if (isPending || sample.isPending) return <LoadingScreen />;
  if (error || sample.error) return <Navigate to={bookPath(id)} replace />;

  // Er bogen ikke betalt, åbner browseren forbindelsen til Stripe i forvejen,
  // så betalingssiden kommer hurtigere frem. Det er kun DNS og TLS: intet af
  // Stripes kode kører, og der sættes ingen cookies, før betalingssiden.
  if (!paid) {
    preconnect('https://js.stripe.com');
    preconnect('https://api.stripe.com');
  }

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Som de andre trin: sidens navn i midten og ?-knappen til højre. */}
      <FlowBackBar
        to="/"
        label={t('nav.toLibrary')}
        width={STORY_WIDTH}
        title={t('sample.pageTitle')}
        action={
          <button
            type="button"
            onClick={() => setGuide(true)}
            aria-label={t('sampleGuide.open')}
            title={t('sampleGuide.open')}
            className="btn border-0 bg-base-200 hover:bg-base-300 btn-circle -mr-1 sv-muted max-sm:size-10 sm:btn-sm"
          >
            <HelpIcon className="size-5" />
          </button>
        }
      />
      <main
        className={`mx-auto flex w-full flex-1 flex-col gap-10 px-4 pt-6 pb-16 sm:px-8 lg:px-12 lg:pt-12 lg:pb-24 ${STORY_WIDTH}`}
      >
        <Listen
          id={id}
          title={book.title}
          cover={book.coverColor}
          locale={book.locale}
          sample={sample.data}
          ready={book.progress.stage !== 'sample'}
        />
      </main>
      <SampleGuide open={guide} onClose={() => setGuide(false)} />
    </div>
  );
}

// ready: bogen er betalt, og stemmen er valgt. En gavebog er betalt på
// forhånd, så den viser stemmevalget uden pris, til stemmen er valgt.
// Afspilleren og købet står i en fast bund (Dock), så købet altid kan ses,
// også på en bærbar. Fordelene står i boksen under teksten, hvor den toner ud.
function Listen({
  id,
  title,
  cover,
  locale,
  sample,
  ready,
}: {
  id: string;
  title: string;
  cover: BookCoverColor;
  locale: string;
  sample: BookSample;
  ready: boolean;
}) {
  const { t } = useI18n();
  // Egen stemme er valgt fra start, når den kan høres. Ellers Ida, så der
  // altid er noget at lytte til.
  const ownFailed = sample.tracks.some((item) => item.voice === 'own' && item.status === 'failed');
  const [voice, setVoice] = useState<SampleVoice>(
    sample.voices.includes('own') && !ownFailed ? 'own' : 'ida',
  );
  const request = useRequestSampleVoice(id);
  const track = sample.tracks.find((item) => item.voice === voice);
  // Egen stemme kan først høres, når der er en stemmeprøve.
  const available = sample.voices.includes(voice);
  // Og købes med, når oplæsningen med den ikke er fejlet.
  const usable = available && !(voice === 'own' && track?.status === 'failed');
  const failed = available && (track?.status === 'failed' || request.isError);
  const [time, setTime] = useState(0);
  const [started, setStarted] = useState(false);
  // En gavebog er betalt; den åbnes, når stemmen er valgt.
  const gift = sample.paid;
  const price = sample.price ? formatPrice(sample.price, locale) : null;
  const buy = useBuy(id, voice, gift);
  const message = buy.error
    ? t(buy.error)
    : !ready && available && !usable
      ? t('sample.ownBroken')
      : null;

  // Den valgte stemme bestilles, første gang den vælges og kan laves.
  const requested = useRef(new Set<SampleVoice>());
  useEffect(() => {
    if (!available || track || requested.current.has(voice)) return;
    requested.current.add(voice);
    request.mutate(voice);
  }, [available, track, voice, request]);

  function choose(next: SampleVoice) {
    setVoice(next);
    setTime(0);
    setStarted(false);
  }

  const action =
    'btn btn-secondary h-12 rounded-full border-0 px-5 text-[15px] font-bold sm:h-14 sm:px-8 sm:text-[17px]';

  return (
    <>
      <header className="sv-step-in hidden flex-col gap-2.5 lg:flex">
        {/* Sidens navn står i headeren, og bogens titel på omslaget, så
            overskriften siger, hvad man ser her. Kun på desktop: på mobil og
            tablet begynder siden med bogen. */}
        <h2 className="sv-display text-5xl leading-tight">{t('sample.title')}</h2>
        <p className="mt-1 text-xl leading-relaxed sv-muted">{t('sample.lead')}</p>
      </header>

      {/* Desktop: omslaget og stemmevalget til venstre, teksten og boksen til
          højre. Omslaget og teksten deler første række, og stemmevalget og
          lås-op-boksen står side om side i rækken under, så de flugter.
          Mobil og tablet: alt under hinanden, og omslaget og lås-op-boksen
          er ét kort øverst (UnlockCover). */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-x-14 lg:gap-y-5">
        <div className="flex flex-col gap-5 lg:contents">
          {!ready && (
            <UnlockCover
              title={title}
              cover={cover}
              gift={gift}
              price={price}
              pages={sample.pages}
            />
          )}
          <div className={`flex flex-col lg:col-start-1 lg:row-start-1 ${ready ? '' : 'max-lg:hidden'}`}>
            <BookCover title={title} cover={cover} />
          </div>
          <div className="flex flex-col gap-5 rounded-3xl border border-base-300 bg-base-200 p-5 sm:p-6 lg:col-start-1 lg:row-start-2">
            <fieldset className="flex flex-col gap-2.5">
              <legend className="sv-eyebrow mb-2.5">{t('sample.voiceTitle')}</legend>
              <div className="flex flex-wrap gap-2">
                {/* Før købet kan egen stemme altid vælges og gøres klar her. */}
                {(ready ? sample.voices : [...STOCK_VOICES, 'own' as const]).map((item) => (
                  <label
                    key={item}
                    className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-5 text-base font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${
                      item === voice
                        ? 'border-primary bg-primary text-primary-content'
                        : 'border-base-300 bg-base-100 hover:border-base-content/30'
                    }`}
                  >
                    <input
                      type="radio"
                      name="voice"
                      value={item}
                      checked={item === voice}
                      onChange={() => choose(item)}
                      className="sr-only"
                    />
                    {/* Låsen viser, at egen stemme skal låses op med samtykke og en prøve. */}
                    {item === 'own' &&
                      (sample.voices.includes('own') ? (
                        <MicIcon className="-ml-1 size-[18px]" />
                      ) : (
                        <LockIcon className="-ml-1 size-[18px]" />
                      ))}
                    {t(`sample.voices.${item}`)}
                  </label>
                ))}
              </div>
            </fieldset>
            {!available && (
              <>
                <div className="h-px bg-base-300" />
                <OwnVoice bookId={id} available={available} />
              </>
            )}
            {/* Teaseren med egen stemme er testen: lyder den forkert, indtales der igen. */}
            {!ready && voice === 'own' && track?.status === 'ready' && (
              <>
                <div className="h-px bg-base-300" />
                <RedoOwnVoice bookId={id} />
              </>
            )}
            {failed && (
              <>
                <div className="h-px bg-base-300" />
                <VoiceFailed
                  onRetry={() => request.mutate(voice)}
                  onFallback={voice === 'own' ? () => choose('ida') : undefined}
                />
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-6 lg:col-start-2 lg:row-start-1">
          <article aria-labelledby="sample-chapter" className="flex flex-col gap-3.5">
            <p className="sv-eyebrow">{t('sample.chapter')}</p>
            <h2 id="sample-chapter" className="sv-display text-[26px] leading-tight lg:text-[30px]">
              {sample.chapterTitle}
            </h2>
            <ReadAlong text={sample.text} words={started ? (track?.words ?? []) : []} time={time} />
            {/* Kun de afsnit, smagsprøven viser begyndelsen af. */}
            <ReportTextLink bookId={id} index={0} shown={(p) => sample.text.includes(p.text.trim().slice(0, 30))} />
          </article>
        </div>
        {!ready && <Unlock gift={gift} price={price} pages={sample.pages} />}
      </div>
      {/* Plads under indholdet, så den faste bund ikke dækker boksen. */}
      <div aria-hidden className="h-10" />

      <Dock label={t('sample.player')} message={message}>
        <Player
          key={voice}
          track={track}
          chapterTitle={sample.chapterTitle}
          note={!available ? t('sample.ownFirst') : failed ? t('sample.failed') : undefined}
          onTime={(seconds) => {
            setTime(seconds);
            setStarted(true);
          }}
        />
        <div className="flex shrink-0 items-center gap-5">
          {!ready && !gift && price && (
            <span className="hidden flex-col items-end leading-tight sm:flex">
              <span className="text-[13px] text-primary-content/80">
                {sample.pages > 0
                  ? t('sample.dockPages', { pages: sample.pages })
                  : t('sample.benefit.once')}
              </span>
              <span className="text-[22px] font-bold">{price}</span>
            </span>
          )}
          {ready ? (
            <Link to={bookPath(id)} className={action}>
              {t('sample.open')}
            </Link>
          ) : (
            <button
              type="button"
              disabled={buy.busy || !usable}
              onClick={buy.submit}
              className={`${action} disabled:bg-primary-content/15 disabled:text-primary-content/60`}
            >
              {buy.busy && <span className="loading loading-spinner loading-sm" />}
              {gift ? (
                t('sample.open')
              ) : (
                <>
                  {/* Mobil har ikke plads til prisen ved siden af, så den står i knappen. */}
                  <span className="sm:hidden">
                    {price ? t('sample.buyShort', { price }) : t('sample.buyNoPrice')}
                  </span>
                  <span className="hidden sm:inline">{t('sample.buyNoPrice')}</span>
                </>
              )}
            </button>
          )}
        </div>
      </Dock>
    </>
  );
}

// Stemmen vælges ved afspilleren og gemmes først her ved købet, så brugeren
// kan skifte frit. Så går det til betalingssiden, hvor længden vælges (buy.tsx).
// En gavebog fra før kreditten er betalt og åbnes i stedet.
function useBuy(id: string, voice: SampleVoice, gift: boolean) {
  const navigate = useNavigate();
  const chooseOwn = useChooseOwnVoice(id);
  const chooseStock = useChooseTextOnly(id);
  const choice = voice === 'own' ? chooseOwn : chooseStock;
  const error: Key | null = choice.isError ? 'voice.error' : null;
  return {
    busy: chooseOwn.isPending || chooseStock.isPending,
    error,
    submit: () => {
      const done = {
        onSuccess: () => navigate(gift ? bookPath(id) : bookPath(id, 'buy')),
      };
      // Ida eller Mads sendes med, så oplæsningen bruger den valgte stemme.
      if (voice === 'own') chooseOwn.mutate(undefined, done);
      else chooseStock.mutate(voice, done);
    },
  };
}

// Den faste bund med afspilleren og købet. Beskeden (fejl, eller hvorfor
// købet er spærret) står under, tæt på knappen.
function Dock({
  label,
  message,
  children,
}: {
  label: string;
  message: string | null;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className="sv-bar fixed inset-x-0 bottom-0 z-30 bg-primary pb-[env(safe-area-inset-bottom)] text-primary-content"
    >
      <div
        className={`relative mx-auto flex items-center gap-3 px-4 py-3 sm:gap-8 sm:px-8 sm:py-5 lg:px-12 ${STORY_WIDTH}`}
      >
        {children}
      </div>
      {message && (
        <p
          role="alert"
          className={`mx-auto -mt-1 px-4 pb-3 text-[13px] text-primary-content/80 sm:-mt-2 sm:px-8 sm:pb-4 sm:text-right lg:px-12 ${STORY_WIDTH}`}
        >
          {message}
        </p>
      )}
    </section>
  );
}

const BENEFITS = [
  { icon: InfinityIcon, label: 'sample.benefit.always' },
  { icon: HeadphonesIcon, label: 'sample.benefit.audiobook' },
  { icon: UsersIcon, label: 'sample.benefit.share' },
] as const;

// Mobil og tablet: bogen og det, man får med den, i ét kort øverst. Bogen
// toner ud i kortet, så teksten står oven på det nederste af den.
function UnlockCover({
  title,
  cover,
  gift,
  price,
  pages,
}: {
  title: string;
  cover: BookCoverColor;
  gift: boolean;
  price: string | null;
  // Bogens sidetal, eller 0 fra en api, der ikke sender det.
  pages: number;
}) {
  const { t } = useI18n();
  const Icon = gift ? CircleCheckIcon : LockIcon;
  return (
    <section
      aria-labelledby="sample-unlock-cover"
      className="flex flex-col overflow-hidden rounded-3xl border border-base-300 bg-base-200 sm:flex-row sm:gap-5 sm:px-6 md:gap-8 md:px-8 lg:hidden"
    >
      <div className="flex h-[230px] shrink-0 justify-center pt-6 [mask-image:linear-gradient(to_bottom,#000_58%,transparent_88%)] sm:self-end md:px-6">
        <CoverBook title={title} cover={cover} />
      </div>
      <div className="relative -mt-5 flex min-w-0 flex-1 flex-col gap-4 p-5 pt-0 sm:mt-0 sm:justify-center sm:px-0 sm:py-7">
        <div className="flex flex-col gap-0.5">
          <h2 id="sample-unlock-cover" className="flex items-center gap-2.5 text-xl font-bold leading-snug">
            <Icon className="size-5 shrink-0" />
            {t(gift ? 'sample.giftTitle' : 'sample.unlockTitle')}
          </h2>
          {gift ? (
            <p className="text-base sv-muted">{t('sample.giftNote')}</p>
          ) : (
            price && (
              <p className="text-base sv-muted">
                {pages > 0 ? t('sample.unlockPages', { pages, price }) : price}
              </p>
            )
          )}
        </div>
        {!gift && (
          <ul className="grid grid-cols-[auto_auto] justify-between gap-x-2 gap-y-3 border-t border-base-300 pt-4 sm:justify-start sm:gap-x-5 md:gap-x-8">
            {BENEFITS.map(({ icon: BenefitIcon, label }) => (
              <li key={label} className="flex items-center gap-1.5 text-15 font-medium leading-snug sm:gap-2">
                <BenefitIcon className="size-4 shrink-0 sm:size-[18px]" />
                {t(label)}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

// Desktop: lås-op-boksen under teksten, hvor den toner ud: det, man får med
// hele bogen. En gavebog er betalt, så den siger bare, at stemmen skal vælges.
function Unlock({
  gift,
  price,
  pages,
}: {
  gift: boolean;
  price: string | null;
  // Bogens sidetal, eller 0 fra en api, der ikke sender det.
  pages: number;
}) {
  const { t } = useI18n();
  const Icon = gift ? CircleCheckIcon : LockIcon;

  return (
    <section
      aria-labelledby="sample-unlock"
      className="hidden flex-col gap-5 rounded-3xl border border-base-300 bg-base-200 p-7 lg:col-start-2 lg:row-start-2 lg:flex"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
        <h2 id="sample-unlock" className="flex items-center gap-2.5 text-lg font-bold">
          <Icon className="size-5 shrink-0" />
          {t(gift ? 'sample.giftTitle' : 'sample.unlockTitle')}
        </h2>
        {!gift && price && (
          <span className="pl-[30px] text-[15px] sv-muted sm:ml-auto sm:pl-0">
            {pages > 0 ? t('sample.unlockPages', { pages, price }) : price}
          </span>
        )}
      </div>
      {gift ? (
        <p className="text-base sv-muted">{t('sample.giftNote')}</p>
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-4">
            {BENEFITS.map(({ icon: BenefitIcon, label }) => (
              <li
                key={label}
                className="flex items-center gap-3 text-base font-medium leading-snug"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-base-300 bg-base-100">
                  <BenefitIcon className="size-[18px]" />
                </span>
                {t(label)}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

// Den valgte stemme kunne ikke laves. For egen stemme er Ida vejen videre;
// at prøve igen er sekundært.
function VoiceFailed({ onRetry, onFallback }: { onRetry: () => void; onFallback?: () => void }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-start gap-3">
      <FormError>{t(onFallback ? 'sample.ownFailed' : 'sample.failed')}</FormError>
      <div className="flex flex-wrap items-center gap-4">
        {onFallback && (
          <button
            type="button"
            onClick={onFallback}
            className="btn btn-primary rounded-full px-5 font-medium"
          >
            {t('sample.listenIda')}
          </button>
        )}
        <button
          type="button"
          onClick={onRetry}
          className={
            onFallback
              ? 'link link-hover min-h-11 text-[15px] sv-muted'
              : 'btn btn-lg rounded-full border-0 bg-base-200 font-medium hover:bg-base-300'
          }
        >
          {t('sample.retry')}
        </button>
      </div>
    </div>
  );
}

// Afspilleren i den faste bund. note står i stedet for afspilningen, når den
// valgte stemme ikke kan høres (ikke klar eller fejlet); uden lyd og uden note
// er oplæsningen ved at blive lavet.
function Player({
  track,
  chapterTitle,
  note,
  onTime,
}: {
  track: SampleTrack | undefined;
  chapterTitle: string;
  note?: string;
  onTime: (seconds: number) => void;
}) {
  const { t } = useI18n();
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const duration = (track?.durationMs ?? 0) / 1000;
  const report = useRef(onTime);
  report.current = onTime;
  // Samme fil beholder sin URL, så lyden ikke starter forfra, når smagsprøven
  // hentes igen (lib/audio-src.ts).
  const latest = track?.url ?? null;
  const [src, setSrc] = useState(latest);
  const wanted = audioSrc(src, latest);
  if (wanted !== src) setSrc(wanted);
  // "Kapitel 1" og kapitlets titel med luft imellem; titlen forkortes, hvis
  // der ikke er plads.
  const title = (
    <span className="flex min-w-0 gap-x-3 text-[15px] font-medium sm:text-base">
      <span className="shrink-0">{t('sample.nowPlaying')}</span>
      <span className="truncate">{chapterTitle}</span>
    </span>
  );

  // Tiden følges pr. skærmbillede, mens lyden spiller, så ordet fremhæves i takt.
  useEffect(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(function tick() {
      const now = audio.current?.currentTime ?? 0;
      setTime(now);
      report.current(now);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  if (note || !track?.url) {
    return (
      <div role="status" className="flex min-w-0 flex-1 items-center gap-3 sm:gap-5">
        <span
          aria-hidden
          className="flex size-12 shrink-0 items-center justify-center gap-[3px] rounded-full bg-primary-content/15 sm:size-14"
        >
          {note ? (
            <PlayIcon className="ml-0.5 size-5 text-primary-content/60" />
          ) : (
            [10, 18, 13, 20, 12].map((height, i) => (
              <span
                key={i}
                className="sv-breath w-[3px] rounded-full bg-primary-content/80"
                style={{ height, animationDelay: `${i * 0.15}s` }}
              />
            ))
          )}
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          {title}
          <span className="truncate text-[13px] text-primary-content/80 sm:text-sm">
            {note ?? t('sample.making')}
          </span>
        </span>
      </div>
    );
  }

  function toggle() {
    const element = audio.current;
    if (!element) return;
    if (element.paused) void element.play();
    else element.pause();
  }

  function seek(seconds: number) {
    const element = audio.current;
    if (!element) return;
    element.currentTime = seconds;
    setTime(seconds);
    report.current(seconds);
  }

  const percent = duration ? Math.min(100, (time / duration) * 100) : 0;

  return (
    <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-5">
      <audio
        ref={audio}
        src={src ?? undefined}
        preload="auto"
        // Er URL'en udløbet (siden har stået åben over en time), bruges den nyeste.
        onError={() => {
          if (latest && latest !== src) setSrc(latest);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={t(playing ? 'sample.pause' : 'sample.play')}
        className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-content text-primary hover:bg-primary-content/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-content sm:size-14"
      >
        {playing ? (
          <PauseIcon className="size-5 sm:size-6" />
        ) : (
          <PlayIcon className="ml-0.5 size-5 sm:size-6" />
        )}
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:max-w-xl sm:gap-2">
        {title}
        {/* Samme tidslinje som afspilleren (.sv-seek), så man kan trække i den. */}
        <div className="flex items-center gap-2.5 text-[13px] tabular-nums text-primary-content/80 sm:gap-3">
          <span>{clock(time)}</span>
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(time, duration || 1)}
            onChange={(event) => seek(Number(event.currentTarget.value))}
            aria-label={t('sample.progress')}
            aria-valuetext={t('player.progressValue', {
              elapsed: spokenClock(time, t),
              total: spokenClock(duration, t),
            })}
            className="sv-seek w-full min-w-0 flex-1"
            style={{ '--progress': `${percent}%` } as CSSProperties}
          />
          <span>{clock(duration)}</span>
        </div>
      </div>
    </div>
  );
}

// Teksten deles i afsnit med ordenes placering bevaret, så tiderne fra
// lydjobbet kan pege på hvert ord. Læste ord står fuldt, det aktuelle har en
// mint markering, der glider fra ord til ord (motion, layoutId), og de
// kommende er dæmpede. Før afspilning står alt fuldt.
// Smagsprøven er kun begyndelsen af kapitel 1 (teaserText, samme tekst som
// læses op), og teksten toner ud mod købet.
function ReadAlong({ text, words, time }: { text: string; words: SampleWord[]; time: number }) {
  const reduce = useReducedMotion();
  const current = words.findIndex((word) => time < word.end);
  const paragraphs: { from: number; to: number }[] = [];
  let from = 0;
  for (const part of text.split('\n\n')) {
    paragraphs.push({ from, to: from + part.length });
    from += part.length + 2;
  }

  return (
    <div className="relative flex flex-col gap-4 text-[19px] leading-[1.75] lg:text-xl">
      {paragraphs.map((paragraph) => {
        const inside = words
          .map((word, index) => ({ word, index }))
          .filter(({ word }) => word.from >= paragraph.from && word.to <= paragraph.to);
        if (inside.length === 0)
          return <p key={paragraph.from}>{text.slice(paragraph.from, paragraph.to)}</p>;
        let cursor = paragraph.from;
        return (
          <p key={paragraph.from}>
            {inside.map(({ word, index }) => {
              const gap = text.slice(cursor, word.from);
              cursor = word.to;
              const state =
                current === -1 || index < current ? 'read' : index === current ? 'now' : 'next';
              return (
                <span key={word.from}>
                  {gap}
                  <span
                    className={
                      state === 'now'
                        ? 'relative isolate'
                        : state === 'next'
                          ? 'sv-muted'
                          : undefined
                    }
                  >
                    {state === 'now' && (
                      <motion.span
                        aria-hidden
                        layoutId="sv-read-along"
                        transition={
                          reduce ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 42 }
                        }
                        className="absolute -inset-x-1 inset-y-0 -z-10 rounded-md bg-accent"
                      />
                    )}
                    {text.slice(word.from, word.to)}
                  </span>
                </span>
              );
            })}
            {text.slice(cursor, paragraph.to)}
          </p>
        );
      })}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-b from-base-100/0 to-base-100"
      />
    </div>
  );
}

