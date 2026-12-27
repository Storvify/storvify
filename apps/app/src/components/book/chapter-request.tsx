import { useCreateChapterRequest, useDecideChapterRequest } from '@storvify/api-client';
import { clock, type ChapterRequest, MAX_WISH_CHARS, wordDiff } from '@storvify/shared';
import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { useI18n } from '../../i18n/i18n';
import { Spaced } from '../ui/spaced';
import type { DraftKey } from '../../lib/answer-draft';
import { deleteTextDraft, loadTextDraft, saveTextDraft } from '../../lib/text-draft';
import { recorderErrorKey, useRecorder } from '../../lib/use-recorder';
import { FormError } from '../ui/form-error';
import { MicLostDialog } from '../recording/mic-lost-dialog';
import {
  KeyboardIcon,
  LightbulbIcon,
  MicIcon,
  PencilIcon,
  SendIcon,
  SquareIcon,
  XIcon,
} from '../icons';

// "Bed om en ændring" nederst på et kapitel i gennemlæsningen
// (docs/BOOK_PIPELINE.md, "Gennemlæsning og lås"). Brugeren fortæller sit
// ønske, eller skriver det i feltet under mikrofonen; AI'en laver et forslag, som brugeren beholder eller
// fortryder. Selve forslaget vises i kapitlets tekst (ReviewChapter).
// Har brugeren markeret et afsnit, står panelet lige under det fremhævede
// afsnit, og ønsket gælder kun det (marked).

type Paragraph = { id: string; text: string };

export function ChapterRequestPanel({
  bookId,
  index,
  request,
  draftKey,
  marked = null,
  notSaid = false,
  quote = null,
  onClose,
  onPick,
  inline = false,
}: {
  bookId: string;
  index: number;
  request: ChapterRequest | null;
  // Hvor det skrevne ønske ligger som kladde (lib/text-draft.ts).
  draftKey: DraftKey;
  // Det markerede afsnit, som ønsket skal gælde.
  marked?: Paragraph | null;
  // "Det har jeg ikke sagt": ønsket er det, der er forkert i afsnittet.
  notSaid?: boolean;
  // Teksten i det afsnit, et sendt ønske gælder.
  quote?: string | null;
  onClose?: () => void;
  // Knappen nederst spørger først, om ønsket gælder hele kapitlet eller et
  // afsnit. Et afsnit vælges i teksten (ReviewChapter).
  onPick?: () => void;
  // Står under et afsnit i teksten i stedet for nederst i kapitlet.
  inline?: boolean;
}) {
  const { t } = useI18n();
  const decide = useDecideChapterRequest(bookId);

  if (request?.status === 'pending') {
    return (
      <Box inline={inline}>
        <p className="flex items-center gap-3 text-[17px]" aria-live="polite">
          <span className="loading loading-spinner loading-sm" />
          {t('request.pending')}
        </p>
        {quote && <Quote text={quote} />}
        {request.wish && <Wish text={request.wish} />}
      </Box>
    );
  }

  if (request?.status === 'proposed') {
    // Under et afsnit: kun de gamle ord, der er skiftet ud, ikke hele afsnittet.
    const proposed = request.paragraphs.find((p) => p.id === request.paragraphId);
    const removed = inline && quote && proposed ? wordDiff(quote, proposed.text).removed : [];
    return (
      <Box inline={inline}>
        <p className="text-[17px] font-bold">
          {t(inline ? 'request.proposedParagraph' : 'request.proposed')}
        </p>
        {removed.length > 0 && <Quote label={t('request.before')} text={removed.join(' … ')} />}
        {request.wish && <Wish text={request.wish} />}
        {decide.isError && <FormError>{t('request.decideError')}</FormError>}
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => decide.mutate({ requestId: request.id, keep: true })}
            disabled={decide.isPending}
            className="btn btn-primary btn-lg flex-1 text-lg font-medium"
          >
            {t('request.keep')}
          </button>
          <button
            type="button"
            onClick={() => decide.mutate({ requestId: request.id, keep: false })}
            disabled={decide.isPending}
            className="btn btn-ghost btn-lg flex-1 text-lg font-medium"
          >
            {t('request.discard')}
          </button>
        </div>
      </Box>
    );
  }

  // Et ønske, AI'en ikke kunne bruge, vises over feltet, så brugeren kan prøve igen.
  const notice =
    request?.status === 'unclear'
      ? t('request.unclear')
      : request?.status === 'failed'
        ? t('request.failed')
        : null;
  return (
    <RequestForm
      bookId={bookId}
      index={index}
      notice={notice}
      draftKey={draftKey}
      marked={marked}
      notSaid={notSaid}
      onClose={onClose}
      onPick={onPick}
    />
  );
}

function RequestForm({
  bookId,
  index,
  notice,
  draftKey,
  marked,
  notSaid,
  onClose,
  onPick,
}: {
  bookId: string;
  index: number;
  notice: string | null;
  draftKey: DraftKey;
  marked: Paragraph | null;
  notSaid: boolean;
  onClose?: () => void;
  onPick?: () => void;
}) {
  const { t } = useI18n();
  // Feltet åbnes med en knap, så kapitlet ikke slutter med et skema. Et
  // markeret afsnit åbner det med det samme.
  const [open, setOpen] = useState(notice !== null || marked !== null);
  const paragraphId = marked?.id;
  const title = notSaid ? 'request.notSaidTitle' : 'request.title';
  // Knappen er trykket, og brugeren vælger mellem hele kapitlet og et afsnit.
  const [choosing, setChoosing] = useState(false);
  // På mobil åbner panelet under afsnittet, ofte under skærmkanten, så det
  // rulles frem.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (marked) box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [marked]);
  // Det skrevne ønske ligger som kladde (lib/text-draft.ts), så det står der
  // igen næste gang.
  const [text, setText] = useState(() => loadTextDraft(draftKey));
  // Skriv i stedet for at tale. Ligger der en skrevet kladde, står feltet fremme.
  const [writing, setWriting] = useState(() => text.trim() !== '');
  // Eksempler på ønsker. Et tryk på ét åbner skrivefeltet med teksten i.
  const [showExamples, setShowExamples] = useState(false);
  function pickExample(example: string) {
    setText(example);
    saveTextDraft(draftKey, example);
    setShowExamples(false);
    setWriting(true);
  }
  const recorder = useRecorder();
  const create = useCreateChapterRequest(bookId, index);

  // Det skrevne bliver stående, når en optagelse kasseres; det tømmes først,
  // når ønsket er sendt.
  function reset() {
    recorder.reset();
    create.reset();
  }
  function send(recording = recorder.recording) {
    if (!recording) return;
    const { blob, durationMs } = recording;
    create.mutate({ audio: blob, durationMs, paragraphId, notSaid }, { onSuccess: reset });
  }
  function sendWritten() {
    create.mutate(
      { text, paragraphId, notSaid },
      {
        onSuccess: () => {
          deleteTextDraft(draftKey);
          setText('');
          reset();
        },
      },
    );
  }

  if (!open && choosing) {
    return (
      <div className="mt-10 flex flex-col gap-3">
        <p className="text-[17px] font-bold">{t('request.title')}</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              setChoosing(false);
              onPick?.();
            }}
            className="btn btn-lg border-0 bg-primary/10 text-lg font-medium text-primary hover:bg-primary/15 active:scale-[0.97]"
          >
            {t('request.pickParagraph')}
          </button>
          <button
            type="button"
            onClick={() => {
              setChoosing(false);
              setOpen(true);
            }}
            className="btn btn-lg border-0 bg-primary/10 text-lg font-medium text-primary hover:bg-primary/15 active:scale-[0.97]"
          >
            {t('request.pickChapter')}
          </button>
          <button
            type="button"
            onClick={() => setChoosing(false)}
            className="btn btn-ghost btn-lg text-lg font-medium"
          >
            {t('request.cancel')}
          </button>
        </div>
      </div>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => (onPick ? setChoosing(true) : setOpen(true))}
        className="btn btn-lg mt-10 w-full border-0 bg-primary/10 text-lg font-medium text-primary hover:bg-primary/15 active:scale-[0.97] sm:w-auto sm:self-start"
      >
        <PencilIcon className="size-5" />
        {t('request.open')}
      </button>
    );
  }

  return (
    <Box inline={marked !== null} ref={box}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[17px] font-bold">{t(title)}</p>
        {/* Krydset lukker begge slags panel. En optagelse i gang kasseres. */}
        <button
          type="button"
          onClick={() => {
            recorder.discard();
            if (onClose) onClose();
            else setOpen(false);
          }}
          aria-label={t('request.close')}
          title={t('request.close')}
          className="btn btn-ghost btn-circle btn-sm -mr-1 -mt-1 sv-muted"
        >
          <XIcon className="size-5" />
        </button>
      </div>
      <p className="text-[15px] leading-relaxed sv-muted">
        {t(notSaid ? 'request.notSaidLead' : marked ? 'request.leadMarked' : 'request.lead')}
      </p>
      {notice && (
        <div role="status" className="alert alert-warning alert-soft text-[15px]">
          {notice}
        </div>
      )}
      {(recorder.error || create.isError) && (
        <div role="alert" className="alert alert-error alert-soft text-[15px]">
          {t(create.isError ? 'request.sendError' : recorderErrorKey(recorder.error))}
        </div>
      )}

      {/* Mens man taler, bliver mikrofonen til en lille bølge, der kun bevæger
          sig med stemmen. Et tryk stopper optagelsen. Ikke interviewets store
          optagekort: et ønske er kort. */}
      {recorder.state === 'recording' && (
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => recorder.stop()}
            aria-label={t('interview.stop')}
            className="btn btn-primary btn-circle size-16 active:scale-[0.97]"
          >
            <VoiceWave analyser={recorder.analyser} />
          </button>
          <p className="text-[15px] sv-muted" aria-live="polite">
            <Spaced>
              <span className="tabular-nums">{clock(recorder.seconds)}</span>
              {t('interview.stopHint')}
            </Spaced>
          </p>
        </div>
      )}

      {/* Bliver mikrofonen væk (micLost), holder optagelsen pause: mikrofonen
          bliver til "Fortsæt", og stop gemmer det sagte som ønsket. */}
      {recorder.micLost && <MicLostDialog onClose={recorder.dismissMicLost} />}
      {recorder.state === 'paused' && (
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={recorder.resume}
            aria-label={t('interview.resume')}
            className="btn btn-primary btn-circle size-16 active:scale-[0.97]"
          >
            <MicIcon className="size-7" />
          </button>
          <p className="text-[15px] sv-muted" aria-live="polite">
            <Spaced>
              <span className="tabular-nums">{clock(recorder.seconds)}</span>
              {t('interview.paused')}
            </Spaced>
          </p>
          <button
            type="button"
            onClick={() => recorder.stop()}
            className="btn border-0 bg-base-200 hover:bg-base-300 rounded-full px-5 font-medium"
          >
            <SquareIcon className="size-4" />
            {t('interview.stop')}
          </button>
        </div>
      )}

      {/* Som i interviewet: mikrofonen i midten og "Skriv" som et mindre valg
          til højre. Skriver man, forsvinder mikrofonen, og feltet får hele
          bredden med knapperne under, så de ikke tager plads fra teksten. */}
      {recorder.state === 'idle' && !writing && (
        <div className="mx-auto grid w-full max-w-sm grid-cols-[1fr_auto_1fr] items-start justify-items-center">
          {/* Eksemplerne er ønsker om ændringer, så de passer ikke her. */}
          {notSaid ? <span /> : <button
            type="button"
            onClick={() => setShowExamples((shown) => !shown)}
            aria-expanded={showExamples}
            aria-controls={`request-examples-${index}`}
            // Cirklens midte flugter med mikrofonens.
            className="group mt-1 flex flex-col items-center gap-1.5 rounded-2xl px-2 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-content"
          >
            <span
              className={`flex size-12 items-center justify-center rounded-full border transition-colors group-active:scale-95 ${
                showExamples
                  ? 'border-primary bg-primary text-primary-content'
                  : 'border-base-300 bg-base-100 group-hover:border-base-content/20'
              }`}
            >
              <LightbulbIcon className="size-5" />
            </span>
            <span className="text-[13px] font-medium sv-muted">{t('request.examples')}</span>
          </button>}
          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => void recorder.start()}
              aria-label={t(notSaid ? 'request.notSaidRecord' : 'request.record')}
              className="btn btn-primary btn-circle size-16 active:scale-[0.97]"
            >
              <MicIcon className="size-7" />
            </button>
            {/* Kort, så "Skriv" har plads ved siden af; knappens navn siger resten. */}
            <p aria-hidden className="text-[17px] font-medium">{t('interview.record')}</p>
          </div>
          <button
            type="button"
            onClick={() => setWriting(true)}
            aria-label={t('interview.writeInstead')}
            // Cirklens midte flugter med mikrofonens.
            className="group mt-1 flex flex-col items-center gap-1.5 rounded-2xl px-2 py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-base-content"
          >
            <span className="flex size-12 items-center justify-center rounded-full border border-base-300 bg-base-100 transition-colors group-hover:border-base-content/20 group-active:scale-95">
              <KeyboardIcon className="size-5" />
            </span>
            <span className="text-[13px] font-medium sv-muted">{t('interview.write')}</span>
          </button>
        </div>
      )}

      {recorder.state === 'idle' && !writing && showExamples && (
        <div id={`request-examples-${index}`} className="flex flex-wrap justify-center gap-2">
          {EXAMPLE_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => pickExample(t(key))}
              className="btn h-auto min-h-10 rounded-full border-0 bg-base-100 px-4 py-2 text-[15px] font-medium hover:bg-base-300 active:scale-[0.97]"
            >
              {t(key)}
            </button>
          ))}
        </div>
      )}

      {recorder.state === 'idle' && writing && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            sendWritten();
          }}
          className="flex w-full flex-col gap-3"
        >
          <label className="sr-only" htmlFor={`request-${index}`}>
            {t(title)}
          </label>
          <textarea
            id={`request-${index}`}
            autoFocus
            rows={3}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              saveTextDraft(draftKey, event.target.value);
            }}
            placeholder={t(notSaid ? 'request.notSaidPlaceholder' : 'request.placeholder')}
            maxLength={MAX_WISH_CHARS}
            className="textarea min-h-0 w-full resize-none rounded-xl px-4 py-3 text-[17px] leading-relaxed [field-sizing:content]"
          />
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setWriting(false)}
              className="btn btn-ghost gap-2 text-[15px] font-medium"
            >
              <MicIcon className="size-5" />
              {t('request.speakInstead')}
            </button>
            <button
              type="submit"
              disabled={!text.trim() || create.isPending}
              className="btn btn-primary gap-2 text-[15px] font-medium active:scale-[0.97]"
            >
              {create.isPending ? (
                <span className="loading loading-spinner loading-sm" />
              ) : (
                <SendIcon className="size-4" />
              )}
              {t('request.send')}
            </button>
          </div>
        </form>
      )}

      {recorder.state === 'recorded' && (
        <>
          <p className="text-[15px]" aria-live="polite">
            {t('request.recorded')}{' '}
            <span className="tabular-nums sv-muted">{clock(recorder.seconds)}</span>
          </p>
          <SendButton onClick={() => send()} disabled={create.isPending} pending={create.isPending} />
          <button
            type="button"
            onClick={reset}
            disabled={create.isPending}
            className="btn btn-ghost w-full text-base font-medium"
          >
            {t('interview.redo')}
          </button>
        </>
      )}

    </Box>
  );
}

function SendButton({
  onClick,
  disabled,
  pending,
}: {
  onClick: () => void;
  disabled: boolean;
  pending: boolean;
}) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="btn btn-primary btn-lg w-full text-lg font-medium"
    >
      {pending && <span className="loading loading-spinner loading-sm" />}
      {t('request.send')}
    </button>
  );
}

// Under et markeret afsnit står boksen tæt på afsnittet; ellers nederst.
export function Box({
  children,
  inline = false,
  ref,
}: {
  children: ReactNode;
  inline?: boolean;
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={ref}
      className={`${inline ? 'mt-1 scroll-mb-32' : 'mt-10'} flex flex-col gap-3 rounded-3xl border border-base-300 bg-base-200 p-5`}
    >
      {children}
    </div>
  );
}

// Afsnittet, ønsket gælder, kort citeret, eller de ord et forslag skifter ud.
function Quote({ text, label }: { text: string; label?: string }) {
  return (
    <blockquote className="line-clamp-3 border-l-4 border-primary/40 pl-3 text-[15px] leading-relaxed sv-muted">
      {label && <span className="font-bold">{label} </span>}
      {text}
    </blockquote>
  );
}

function Wish({ text }: { text: string }) {
  const { t } = useI18n();
  return (
    <p className="text-[15px] leading-relaxed sv-muted">
      {t('request.yourWish', { wish: text })}
    </p>
  );
}

// Ønsker, som AI'en forstår: forkort, uddyb, ret fakta og ret tone.
const EXAMPLE_KEYS = [
  'request.example.shorten',
  'request.example.expand',
  'request.example.facts',
  'request.example.tone',
] as const;

// Stregernes form: højest i midten, som afspillerens bølge (SoundWave).
const WAVE_SHAPE = [0.55, 0.8, 1, 0.8, 0.55];
// Laveste højde, så bølgen står stille, men synlig, når man tier.
const WAVE_REST = 0.25;
// Under dette niveau er det støj i rummet, ikke tale.
const WAVE_GATE = 0.12;

// Mikrofonens lille bølge under optagelsen: fem streger, der følger stemmen og
// står stille i stilhed. Stregerne opdateres direkte i DOM'en hver frame, ikke
// via React, så telefonen ikke skal rendere 60 gange i sekundet.
function VoiceWave({ analyser }: { analyser: AnalyserNode | null }) {
  const bars = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    if (!analyser || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const data = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0;
    function draw() {
      analyser!.getByteFrequencyData(data);
      // Talens frekvenser, ca. 90-1000 Hz.
      let sum = 0;
      for (let i = 1; i <= 12; i++) sum += data[i] ?? 0;
      const raw = sum / 12 / 255;
      const level = raw < WAVE_GATE ? 0 : Math.min(1, (raw - WAVE_GATE) * 2);
      bars.current.forEach((bar, i) => {
        if (bar) bar.style.transform = `scaleY(${WAVE_REST + (1 - WAVE_REST) * level * WAVE_SHAPE[i]!})`;
      });
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [analyser]);

  return (
    <span aria-hidden className="flex h-7 items-center gap-[3px]">
      {WAVE_SHAPE.map((_, i) => (
        <span
          key={i}
          ref={(el) => {
            bars.current[i] = el;
          }}
          className="h-full w-[3px] rounded-full bg-current transition-transform duration-100 ease-out"
          style={{ transform: `scaleY(${WAVE_REST})` }}
        />
      ))}
    </span>
  );
}
