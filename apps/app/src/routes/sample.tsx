import {
  queryKeys,
  useBook,
  useBookSample,
  useCheckout,
  useRequestSampleVoice,
} from '@storvify/api-client';
import type { BookSample, SampleTrack, SampleVoice, SampleWord } from '@storvify/shared';
import { useQueryClient } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router';
import { FormError } from '../components/auth-shell';
import { FLOW_WIDTH, FlowBackBar } from '../components/flow';
import {
  BookOpenIcon,
  CheckIcon,
  DownloadIcon,
  HeadphonesIcon,
  LockIcon,
  MicIcon,
  PauseIcon,
  PlayIcon,
  UsersIcon,
} from '../components/icons';
import { useI18n } from '../i18n/i18n';
import { useSession } from '../lib/use-session';
import { useDisplayName } from '../lib/user';

// Smagsprøven og købet (designet "Smagsprøve og betaling" i Kundedashboard):
// omslaget og afspilleren til venstre, teksten læst med og muren til højre.
// Lyden laves først, når en stemme vælges. Kommer brugeren tilbage fra
// Stripe (?paid=1), venter siden på webhooken.
export function Sample() {
  const { id = '' } = useParams();
  const session = useSession();
  if (!session) return null;
  return <SamplePage id={id} user={session.user} />;
}

function SamplePage({ id, user }: { id: string; user: User }) {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const returned = params.get('paid') === '1';
  const { data: book, isPending, error } = useBook(id);
  const sample = useBookSample(id, { awaitingPayment: returned });
  const name = useDisplayName(user);
  const queryClient = useQueryClient();
  const paid = sample.data?.paid ?? false;

  // Når webhooken har markeret bogen betalt, skifter bogens trin til klar.
  useEffect(() => {
    if (paid) void queryClient.invalidateQueries({ queryKey: queryKeys.books.detail(id) });
  }, [paid, id, queryClient]);

  if (isPending || sample.isPending) return null;
  if (error || sample.error) return <Navigate to={`/books/${id}`} replace />;

  return (
    <div className="flex min-h-dvh flex-col">
      <FlowBackBar to="/" label={t('nav.toLibrary')} width={FLOW_WIDTH} />
      <main
        className={`mx-auto flex w-full flex-1 flex-col gap-10 px-4 pt-6 pb-16 sm:px-8 lg:px-12 lg:pt-12 lg:pb-24 ${FLOW_WIDTH}`}
      >
        {returned ? (
          <Thanks id={id} title={book.title} author={name} paid={paid} />
        ) : (
          <Listen
            id={id}
            title={book.title}
            author={name}
            locale={book.locale}
            sample={sample.data}
          />
        )}
      </main>
    </div>
  );
}

function Cover({ title, author }: { title: string; author: string | null }) {
  const { t } = useI18n();
  return (
    <div className="flex h-72 items-center justify-center rounded-3xl bg-base-200 lg:h-[340px]">
      {/* Omslaget er en tegning som på "Bogen er klar", så titlen følger ikke tekststørrelsen. */}
      <div
        aria-hidden
        className="flex h-[230px] w-[170px] flex-col rounded-[6px_16px_16px_6px] border-l-8 border-black/35 bg-primary px-5 py-6 text-primary-content shadow-[0_18px_40px_-18px_rgba(69,6,42,0.55)] lg:h-[270px] lg:w-[200px]"
      >
        {author && (
          <span className="sv-eyebrow text-[11px] text-primary-content/80">
            {t('ready.by', { name: author.split(/\s+/)[0] ?? author })}
          </span>
        )}
        <span className="sv-display mt-3 text-[24px] leading-[1.1] lg:text-[28px]">{title}</span>
        <span className="mt-auto flex gap-1.5">
          <span className="size-[7px] rounded-full bg-secondary" />
          <span className="size-[7px] rounded-full bg-primary-content" />
        </span>
      </div>
    </div>
  );
}

function Listen({
  id,
  title,
  author,
  locale,
  sample,
}: {
  id: string;
  title: string;
  author: string | null;
  locale: string;
  sample: BookSample;
}) {
  const { t } = useI18n();
  const [voice, setVoice] = useState<SampleVoice>(sample.voices[0] ?? 'ida');
  const request = useRequestSampleVoice(id);
  const track = sample.tracks.find((item) => item.voice === voice);
  const [time, setTime] = useState(0);
  const [started, setStarted] = useState(false);

  // Den valgte stemme bestilles, første gang den vælges.
  const requested = useRef(new Set<SampleVoice>());
  useEffect(() => {
    if (track || requested.current.has(voice)) return;
    requested.current.add(voice);
    request.mutate(voice);
  }, [track, voice, request]);

  function choose(next: SampleVoice) {
    setVoice(next);
    setTime(0);
    setStarted(false);
  }

  return (
    <>
      <header className="sv-step-in flex max-w-2xl flex-col gap-2.5">
        <p className="sv-eyebrow">{t('sample.eyebrow')}</p>
        <h1 className="sv-display text-[32px] leading-tight lg:text-5xl">{title}</h1>
        <p className="mt-1 text-[17px] leading-relaxed sv-muted lg:text-xl">{t('sample.lead')}</p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start lg:gap-14">
        <div className="flex flex-col gap-5 lg:sticky lg:top-20">
          <Cover title={title} author={author} />
          <section
            aria-label={t('sample.player')}
            className="flex flex-col gap-5 rounded-3xl border border-base-300 bg-base-200 p-5 sm:p-6"
          >
            <fieldset className="flex flex-col gap-2.5">
              <legend className="sv-eyebrow mb-2.5">{t('sample.voice')}</legend>
              <div className="flex flex-wrap gap-2">
                {sample.voices.map((item) => (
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
                    {item === 'own' && <MicIcon className="-ml-1 size-[18px]" />}
                    {t(`sample.voices.${item}`)}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="h-px bg-base-300" />
            <Player
              key={voice}
              track={track}
              chapterTitle={sample.chapterTitle}
              failed={track?.status === 'failed' || request.isError}
              onRetry={() => request.mutate(voice)}
              onTime={(seconds) => {
                setTime(seconds);
                setStarted(true);
              }}
            />
          </section>
        </div>

        <div className="flex flex-col gap-7">
          <article aria-labelledby="sample-chapter" className="flex flex-col gap-3.5">
            <p className="sv-eyebrow">{t('sample.chapter')}</p>
            <h2 id="sample-chapter" className="sv-display text-[26px] leading-tight lg:text-[30px]">
              {sample.chapterTitle}
            </h2>
            <ReadAlong text={sample.text} words={started ? (track?.words ?? []) : []} time={time} />
            {!sample.paid && (
              <p className="flex items-center gap-2.5 text-base font-medium">
                <LockIcon className="size-[18px] shrink-0" />
                {t('sample.locked')}
              </p>
            )}
          </article>
          {sample.paid ? (
            <Link to={`/books/${id}`} className="btn btn-primary btn-lg w-full text-lg font-medium sm:w-auto sm:self-start sm:px-10">
              <BookOpenIcon className="size-5" />
              {t('sample.open')}
            </Link>
          ) : (
            <Paywall id={id} sample={sample} locale={locale} />
          )}
        </div>
      </div>
    </>
  );
}

function formatTime(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

function Player({
  track,
  chapterTitle,
  failed,
  onRetry,
  onTime,
}: {
  track: SampleTrack | undefined;
  chapterTitle: string;
  failed: boolean;
  onRetry: () => void;
  onTime: (seconds: number) => void;
}) {
  const { t } = useI18n();
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const duration = (track?.durationMs ?? 0) / 1000;
  const report = useRef(onTime);
  report.current = onTime;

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

  if (failed) {
    return (
      <div className="flex flex-col items-start gap-3">
        <FormError>{t('sample.failed')}</FormError>
        <button type="button" onClick={onRetry} className="btn btn-lg rounded-full border-base-300 bg-base-100 font-medium">
          {t('sample.retry')}
        </button>
      </div>
    );
  }

  if (!track?.url) {
    return (
      <div role="status" className="flex items-center gap-4">
        <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center gap-[3px] rounded-full bg-base-100">
          {[14, 24, 18, 28, 16].map((height, i) => (
            <span
              key={i}
              className="sv-breath w-[3px] rounded-full bg-base-content/70"
              style={{ height, animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="text-[15px] font-bold">{t('sample.making')}</span>
          <span className="text-sm sv-muted">{t('sample.makingNote')}</span>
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

  return (
    <div className="flex items-center gap-4">
      <audio
        ref={audio}
        src={track.url}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={t(playing ? 'sample.pause' : 'sample.play')}
        className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content hover:bg-neutral focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {playing ? <PauseIcon className="size-6" /> : <PlayIcon className="ml-1 size-6" />}
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="truncate text-[15px] font-bold leading-snug">
          {t('sample.nowPlaying', { title: chapterTitle })}
        </span>
        <progress
          className="progress h-1.5 w-full"
          value={time}
          max={duration || 1}
          aria-label={t('sample.progress')}
        />
        <span className="flex justify-between text-[13px] tabular-nums sv-muted">
          <span>{formatTime(time)}</span>
          <span>{formatTime(duration)}</span>
        </span>
      </div>
    </div>
  );
}

// Teksten deles i afsnit med ordenes placering bevaret, så tiderne fra
// lydjobbet kan pege på hvert ord. Læste ord står fuldt, det aktuelle
// fremhæves, og de kommende er dæmpede. Før afspilning står alt fuldt.
function ReadAlong({ text, words, time }: { text: string; words: SampleWord[]; time: number }) {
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
        if (inside.length === 0) return <p key={paragraph.from}>{text.slice(paragraph.from, paragraph.to)}</p>;
        let cursor = paragraph.from;
        return (
          <p key={paragraph.from}>
            {inside.map(({ word, index }) => {
              const gap = text.slice(cursor, word.from);
              cursor = word.to;
              const state = current === -1 || index < current ? 'read' : index === current ? 'now' : 'next';
              return (
                <span key={word.from}>
                  {gap}
                  <span
                    className={
                      state === 'now'
                        ? '-mx-0.5 rounded-md bg-accent px-0.5'
                        : state === 'next'
                          ? 'sv-muted'
                          : undefined
                    }
                  >
                    {text.slice(word.from, word.to)}
                  </span>
                </span>
              );
            })}
            {text.slice(cursor, paragraph.to)}
          </p>
        );
      })}
      {/* Teksten toner ud mod muren. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-b from-base-100/0 to-base-100" />
    </div>
  );
}

function Paywall({ id, sample, locale }: { id: string; sample: BookSample; locale: string }) {
  const { t } = useI18n();
  const checkout = useCheckout(id);
  const price =
    sample.price &&
    new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: sample.price.currency.toUpperCase(),
      maximumFractionDigits: sample.price.amount % 100 === 0 ? 0 : 2,
    }).format(sample.price.amount / 100);
  const benefits = [
    { icon: BookOpenIcon, label: t('sample.benefit.read') },
    {
      icon: HeadphonesIcon,
      label: t(sample.readAloud === 'voice' ? 'sample.benefit.listenOwn' : 'sample.benefit.listen'),
    },
    { icon: DownloadIcon, label: t('sample.benefit.download') },
    { icon: UsersIcon, label: t('sample.benefit.share') },
  ];

  return (
    <section
      aria-labelledby="sample-buy"
      className="flex flex-col gap-6 rounded-3xl bg-primary p-6 text-primary-content sm:p-9"
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="sample-buy" className="sv-display text-[26px] leading-tight lg:text-[30px]">
            {t('sample.buyTitle')}
          </h2>
          {price && <span className="sv-display text-[26px] leading-none lg:text-[30px]">{price}</span>}
        </div>
        <p className="text-base text-primary-content/80">{t('sample.once')}</p>
      </div>
      <ul className="grid gap-x-5 gap-y-3.5 text-base leading-snug sm:grid-cols-2">
        {benefits.map(({ icon: Icon, label }) => (
          <li key={label} className="flex items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-content/12">
              <Icon className="size-[18px]" />
            </span>
            {label}
          </li>
        ))}
      </ul>
      <div className="mt-1 flex flex-col gap-2.5">
        {checkout.isError && <FormError>{t('sample.checkoutError')}</FormError>}
        <button
          type="button"
          disabled={checkout.isPending}
          onClick={() =>
            checkout.mutate(undefined, { onSuccess: ({ url }) => window.location.assign(url) })
          }
          className="btn btn-secondary btn-lg h-15 w-full rounded-full text-lg font-bold"
        >
          {checkout.isPending && <span className="loading loading-spinner loading-sm" />}
          {price ? t('sample.buy', { price }) : t('sample.buyNoPrice')}
        </button>
        <span className="flex items-center justify-center gap-1.5 text-sm text-primary-content/80">
          <LockIcon className="size-3.5" />
          {t('sample.secure')}
        </span>
      </div>
    </section>
  );
}

// Tilbage fra Stripe: betalingen er gået igennem, og vi venter på webhooken,
// som er eneste sandhed. Siden spørger igen, til bogen er betalt.
function Thanks({
  id,
  title,
  author,
  paid,
}: {
  id: string;
  title: string;
  author: string | null;
  paid: boolean;
}) {
  const { t } = useI18n();
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center lg:gap-14">
      <Cover title={title} author={author} />
      <section className="sv-step-in flex flex-col gap-3">
        <p className="sv-eyebrow">{t('sample.thanksEyebrow')}</p>
        <h1 className="sv-display text-[32px] leading-tight lg:text-5xl">{t('sample.thanksTitle')}</h1>
        <ul className="mt-4 flex flex-col gap-3 text-[17px]">
          <li className="flex items-center gap-3">
            <span className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-content">
              <CheckIcon className="size-4" />
            </span>
            {t('sample.received')}
          </li>
          <li className="flex items-center gap-3" role="status">
            {paid ? (
              <span className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-content">
                <CheckIcon className="size-4" />
              </span>
            ) : (
              <span className="flex size-7 items-center justify-center">
                <span className="loading loading-spinner loading-sm" />
              </span>
            )}
            {t(paid ? 'sample.unlocked' : 'sample.unlocking')}
          </li>
        </ul>
        {paid && (
          <Link
            to={`/books/${id}`}
            className="btn btn-primary btn-lg mt-6 w-full text-lg font-medium sm:w-auto sm:self-start sm:px-10"
          >
            <BookOpenIcon className="size-5" />
            {t('sample.open')}
          </Link>
        )}
      </section>
    </div>
  );
}
