import {
  useBook,
  useBookAnswers,
  useBookStory,
  useBookVoice,
  useSaveAudioAnswer,
  useSaveTextAnswer,
  useUpdateAnswer,
  useStartFacts,
  queryKeys,
  useChooseQuestion,
  useReportFollowUp,
  useSetTopicShape,
  useUpdateTopics,
} from '@storvify/api-client';
import {
  followUpOrder,
  topicEnoughMinutes,
  minimumMinutes,
  topicMinutes,
  answeredQuestions,
  answeredMainQuestions,
  followUpQueue,
  mainQuestionOf,
  TOPIC_QUESTIONS,
  type FollowUpReportReason,
  type TopicFollowUp,
  type TopicShape,
  type Answer,
  type BookAnswers,
  type BookStory,
} from '@storvify/shared';
import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { SheetHandle, useDragToClose, useMedia } from '../../components/ui/drag-to-close';
import { DeleteAnswerDialog } from '../../components/book/answer-actions';
import { DictateButton, type DictateState } from '../../components/book/dictate-button';
import {
  Link,
  Navigate,
  useNavigate,
  useOutletContext,
  useParams,
  useSearchParams,
} from 'react-router';
import { FormError } from '../../components/ui/form-error';
import { FADE_ABOVE, STORY_WIDTH } from '../../components/book/flow';
import { ThreadRow } from '../../components/book/thread-row';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CopyIcon,
  HelpIcon,
  KeyboardIcon,
  MicIcon,
  PencilIcon,
  RetryIcon,
  ShuffleIcon,
  SwitchIcon,
  TrashIcon,
  ListIcon,
  XIcon,
} from '../../components/icons';
import { interviewGuideSeen, InterviewGuide } from '../../components/book/interview-guide';
import { TellingGuide } from '../../components/book/telling-guide';
import { VoiceConsentDialog, voiceAsked } from '../../components/book/voice-consent-dialog';
import { RecordingCard } from '../../components/recording/recording-card';
import { MicLostDialog } from '../../components/recording/mic-lost-dialog';
import {
  MAIN_CIRCLE,
  MAIN_ICON,
  MAIN_LABEL,
  MAIN_SLOT,
  SIDE_CIRCLE,
  SIDE_LABEL,
  SIDE_SLOT,
  SLOT,
  SLOTS,
} from '../../components/recording/slots';
import { TopicBar, TopicMark, TopicRing } from '../../components/book/topic-progress';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n } from '../../i18n/i18n';
import { latestDraftTopic, loadDraft } from '../../lib/answer-draft';
import { useAnswerParts } from '../../lib/answer-parts';
import { answerSource } from '../../lib/answer-source';
import { answerMainAsk, mainAsk, mainCount, mainQuestions, reserveAsk, type Ask } from '../../lib/question';
import {
  deleteTextDraft,
  deleteTopicTextDrafts,
  loadTextDraft,
  saveTextDraft,
  type TextDraftKey,
} from '../../lib/text-draft';
import { skipUnderway } from '../../lib/topic-skip';
import { useRecorder, type Recording } from '../../lib/use-recorder';
import { useVisualViewport } from '../../lib/use-visual-viewport';

// Interviewet i fuld skærm (designet "Ny: interviewet som ét flow" i
// Start/StoryFlow, I2-I5). Ét emne ad gangen: emnets hovedspørgsmål stort,
// ledetrådene under, hvis man går i stå, og mikrofonen fast i bunden. Over
// mikrofonen står bjælken med det, der er fortalt under emnet; den åbner et ark
// med svarene, hvor man også kan tilføje mere med tekst. Under optagelsen viser et mørkt kort tid
// og bølge; på pause vælger man forfra, fortsæt eller færdig, og "Færdig med
// svaret" gemmer. Emnets tre hovedspørgsmål stilles i rækkefølge, og man
// bliver på emnet, til de tre trin er besvaret (TOPIC_QUESTIONS), og går så
// videre til næste emne. Første gang åbner mini-guiden oven på skærmen.
// Hjælpeknappen øverst forklarer den måde, emnet fortælles på (TellingGuide),
// og åbner mini-guiden igen i emner uden en måde. Designets I4 (ret det skrevne lige
// efter optagelsen) venter på transskriptionen og er ikke bygget.
//
// Er emnets hovedspørgsmål besvaret, står et opfølgende spørgsmål som
// overskrift, og ?more=1 er runde 2 ("Fortæl mere"), hvor emnerne tages efter, hvor lidt der er
// fortalt (docs/STORY_FLOW.md).
//
// En optagelse, der ikke blev gemt, ligger som kladde på enheden
// (lib/answer-draft.ts). Interviewet åbner på kladdens emne og viser den som en
// optagelse på pause: færdig, fortsæt eller start forfra.
export function Interview() {
  const { id = '' } = useParams();
  const session = useOutletContext<Session>();
  const { locale } = useI18n();
  const { data: book, isPending, error } = useBook(id);
  const story = useBookStory(id, locale);
  // Svarene hentes her, så rækkefølgen i runde 2 kendes fra første visning.
  const answers = useBookAnswers(id, locale);

  if (isPending || story.isPending || answers.isPending) return <LoadingScreen />;
  if (error || story.error || answers.error) return <Navigate to="/" replace />;
  // Fortæl frit har ingen emner; den bog hører til sine minder. En færdig bog
  // viser ikke sin konstruktion igen.
  if (book.setupStep || book.flow.includes('memories') || book.progress.stage === 'ready') {
    return <Navigate to={`/books/${id}`} replace />;
  }
  return (
    <InterviewScreen
      id={id}
      bookId={book.id}
      topicGoal={topicEnoughMinutes(book.templateId, story.data.topics.length, book.extraPages)}
      userId={session.user.id}
      topics={story.data.topics}
      answerTopics={answers.data.topics}
      editable={answers.data.editable}
      answerCount={story.data.answerCount}
      enough={story.data.enough}
      shape={story.data.shape}
    />
  );
}

function InterviewScreen({
  id,
  bookId,
  topicGoal,
  userId,
  topics,
  answerTopics,
  editable,
  answerCount,
  enough,
  shape,
}: {
  // id er bogen i adressen (koden eller uuid'en); kladderne gemmes under
  // uuid'en, så de findes, uanset hvilken adresse interviewet åbnes fra.
  id: string;
  bookId: string;
  // Emnets mål i minutter: bogens minutter delt på emnerne.
  topicGoal: number;
  userId: string;
  topics: BookStory['topics'];
  // Svarene pr. emne: det, der er fortalt, og hvor meget.
  answerTopics: BookAnswers['topics'];
  // Svarene kan rettes og slettes (BookAnswers.editable).
  editable: boolean;
  answerCount: number;
  enough: boolean;
  // Bogens måde at fortælle på, når den kan skiftes (BookStory.shape).
  shape: TopicShape | null;
}) {
  const { t, locale } = useI18n();
  const [params, setParams] = useSearchParams();
  // Fra "Dine svar" åbnes et bestemt emne (?topic=), ellers det første uden svar.
  const fromParam = topics.findIndex((topic) => topic.key === params.get('topic'));
  const firstOpen = topics.findIndex((topic) => topic.status !== 'done');
  // Runde 2 ("Fortæl mere", ?more=1) begynder ved emnet med mindst fortalt og
  // går derfra videre i bogens rækkefølge.
  const [more, setMore] = useState(params.get('more') === '1');
  const moreOrder = () =>
    followUpOrder(
      topics.map((item) => ({
        key: item.key,
        minutes: topicMinutes(answerTopics.find((a) => a.key === item.key)?.answers ?? []),
      })),
    );
  // Runden begynder ved det første emne i rækkefølgen, der har et spørgsmål
  // klar: spørgsmålene til et svar, der lige er gemt, er først klar lidt efter.
  const moreStart = (keys: string[]) => {
    const ready = keys.find(
      (key) => (topics.find((item) => item.key === key)?.followUps.length ?? 0) > 0,
    );
    return topics.findIndex((item) => item.key === (ready ?? keys[0]));
  };
  const initialIndex =
    fromParam !== -1
      ? fromParam
      : more
        ? moreStart(moreOrder())
        : firstOpen === -1
          ? topics.length
          : firstOpen;
  const [index, setIndex] = useState(initialIndex);
  // Det spørgsmål, man selv har valgt som overskrift ("Et andet spørgsmål"):
  // et af hovedspørgsmålene eller et bestemt opfølgende spørgsmål. Et valgt
  // opfølgende spørgsmål holdes fast, også hvis nye spørgsmål afløser det.
  // null = det næste i rækken (nextQuestion nedenfor).
  const [chosen, setChosen] = useState<Ask | null>(null);
  // Et emne har tre trin (TOPIC_QUESTIONS). Har emnet ikke et hovedspørgsmål
  // til hvert (bogtyper uden katalog), bliver man efter et gemt svar på emnet
  // og venter på næste spørgsmål, som AI'en stiller, når svaret er skrevet
  // ned. Kommer der ikke noget inden for WAIT_MS, kan man fortælle mere om
  // emnet eller gå videre.
  const [waiting, setWaiting] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  // Spørgsmål, der lige er besvaret, før listen er hentet igen: et
  // opfølgendes id eller <emne>/main-<nummer> for et hovedspørgsmål.
  const [justAnswered, setJustAnswered] = useState<string[]>([]);
  const queryClient = useQueryClient();
  // Var der nok til bogen, da runde 2 begyndte? Når bogen når mærket
  // undervejs, vises slutskærmen én gang, så snart man ikke er midt i et svar.
  const [enoughAtStart, setEnoughAtStart] = useState(enough);
  // Optagelsen er en kladde fra et tidligere besøg, ikke lige optaget.
  const [restored, setRestored] = useState(false);
  // Optageren er lukket med krydset: optagelsen venter på pause (og som kladde
  // på enheden), og bunden viser "Fortsæt", der åbner den igen.
  const [parked, setParked] = useState(false);
  // Der er gemt et skrevet svar, mens optagelsen ventede. Så står der et nyt
  // spørgsmål, og optagelsen gemmes uden spørgsmål, som en kladde.
  const [detached, setDetached] = useState(false);
  const recorder = useRecorder();
  const recording = recorder.state;
  const seconds = recorder.seconds;
  const saveAudio = useSaveAudioAnswer(id);
  // Delene af en lang optagelse og en kladde, man fortsætter på, gemmes i
  // baggrunden, mens man taler videre, så de har deres egen tilstand og ikke
  // nulstilles, når man går videre.
  const parts = useAnswerParts(id, userId, bookId);
  const skip = useUpdateTopics(id, locale);
  // "Spring emnet over" låser knapperne, til listen er hentet igen uden
  // emnet, ikke til hele bogen er hentet igen (lib/topic-skip.ts).
  const skipping = skipUnderway(
    skip.isPending,
    skip.variables?.topics ?? [],
    topics.map((item) => item.key),
  );
  const choose = useChooseQuestion(id, locale);
  // Arket med bogens emner ("Skift emne").
  const [pickingTopic, setPickingTopic] = useState(false);
  // Arket, der skifter bogens måde at fortælle på: tre brede spørgsmål pr.
  // emne eller ét åbent (docs/STORY_FLOW.md, "To måder at fortælle på").
  // Arket husker den måde, der skiftes til: bogens måde skifter, mens det er
  // åbent, og så ville det ellers vise det modsatte skift.
  const setShape = useSetTopicShape(id, locale);
  const [switchingTo, setSwitchingTo] = useState<TopicShape | null>(null);
  // Hjælpearket om måden, emnet fortælles på (?-knappen).
  const [helping, setHelping] = useState(false);
  const otherShape: TopicShape = shape === 'open' ? 'broad' : 'open';
  // "Passer ikke?" (M9): det opfølgende spørgsmål, der meldes, mens arket er åbent.
  const report = useReportFollowUp(id, locale);
  const [reporting, setReporting] = useState<TopicFollowUp | null>(null);
  const saving = saveAudio.isPending;
  const saveFailed = saveAudio.isError;

  const voice = useBookVoice(id);
  const [askVoice, setAskVoice] = useState(false);

  // Første gang man skal fortælle (endnu ingen svar): uden samtykke 2 spørges
  // der om stemmen først, og så kommer mini-guiden, hvis den ikke er set på
  // enheden. Ref'en holder det til én gang pr. besøg: setParams skifter
  // identitet ved hvert skift i URL'en.
  const guideShown = useRef(false);
  useEffect(() => {
    if (guideShown.current || answerCount > 0 || !voice.data) return;
    guideShown.current = true;
    // Afgøres én gang, når stemmens samtykke er hentet fra api'en og
    // localStorage er tjekket, så det kan ikke regnes ud under render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!voice.data.consented && !voiceAsked(id)) setAskVoice(true);
    else if (!interviewGuideSeen()) setParams({ guide: '1' }, { replace: true });
  }, [answerCount, setParams, voice.data, id]);

  function voiceAnswered() {
    setAskVoice(false);
    if (!interviewGuideSeen()) setParams({ guide: '1' }, { replace: true });
  }

  // Arket med det, man har fortalt.
  const [showTold, setShowTold] = useState(false);
  // "Skriv" skifter bunden fra mikrofonen til et tekstfelt på samme plads.
  // ?write=1 (fra "Skriv" ved et nyt spørgsmål i "Dine svar") åbner med feltet.
  const [writing, setWriting] = useState(params.get('write') === '1');
  // På mobil står skrivefeltet i et lag over tastaturet (WriteLayer), ellers i bunden.
  const mobile = useMedia('(max-width: 639px)');
  const reached = more && enough && !enoughAtStart;
  const topic = reached && recording === 'idle' && !showTold && !writing ? undefined : topics[index];
  const topicKey = topic?.key;
  // Har emnet svar og åbne opfølgninger, står en af dem som overskrift.
  // Det, der allerede er fortalt under emnet. Et svar, brugeren har tømt i
  // "Dine svar", vises ikke.
  const told = (answerTopics.find((item) => item.key === topicKey)?.answers ?? []).filter(
    (answer) => answer.text !== '',
  );
  // Emnets hovedspørgsmål, og hvilke der er besvaret.
  const mains = topic ? mainQuestions(topic, t) : [];
  const answeredMains = new Set([
    ...answeredMainQuestions(told),
    ...mains.flatMap((_, i) => (justAnswered.includes(`${topicKey}/main-${i}`) ? [i] : [])),
  ]);
  const nextMain = mains.findIndex((_, i) => !answeredMains.has(i));
  const followUps = (topic?.status === 'done' ? topic.followUps : []).filter(
    (question) =>
      !justAnswered.includes(question.id) && !told.some((answer) => answer.followUp?.id === question.id),
  );
  // Om brugerens egen periode kommer der først spørgsmål, når der er fortalt
  // nok (followUpMinutes). Indtil da står emnets eget spørgsmål, og der
  // ventes ikke. Dele af optagelsen, der er ved at blive sendt, tæller med,
  // så ringen om "Færdig" ikke er tom et øjeblik hvert 5. minut.
  const toldMinutes = minimumMinutes(told) + (topic ? parts.pendingMs(topic.key) : 0) / 60_000;
  const minimum = topic?.followUpMinutes ?? null;
  const belowMinimum = minimum !== null && toldMinutes < minimum;
  // Mens der ventes på næste spørgsmål, står der ikke et gammelt som overskrift.
  const waitingNow =
    waiting && !timedOut && !belowMinimum && nextMain === -1 && followUps.length === 0 && chosen === null;
  // ?question=<id> eller ?main=<nummer> (fra et nyt spørgsmål i "Dine svar")
  // vælger netop det spørgsmål. Er et opfølgende besvaret, står det ikke
  // længere i listen, og så gælder det næste i rækken igen.
  const linkedMain = Number(params.get('main'));
  const linked: Ask | undefined =
    followUps.find((question) => question.id === params.get('question')) ??
    (params.has('main') && mains[linkedMain] ? mainAsk(linkedMain, mains[linkedMain].text) : undefined);
  // Uden et valg står det næste i rækken: emnets første hovedspørgsmål uden
  // svar, og når de er besvaret, et opfølgende: en uddybning først, og et nyt
  // spor, når en uddybning er besvaret (followUpQueue). Er der ingen, står det
  // første hovedspørgsmål, så man kan fortælle mere om emnet.
  const current: Ask | undefined =
    chosen ??
    linked ??
    (nextMain !== -1
      ? mainAsk(nextMain, mains[nextMain]!.text)
      : followUpQueue(
          followUps,
          told.flatMap((answer) => (answer.followUp ? [answer.followUp.kind] : [])),
        )[0]);
  const followUp = current?.kind === 'main' ? undefined : current;
  // Hvor langt emnet er mod minimum med optagelsen, der er i gang. Det står
  // som ringen om "Færdig" i optageren, kun ved emnets eget spørgsmål.
  const minimumShare =
    minimum !== null && !followUp
      ? // Delene, der allerede er gemt, står i det fortalte.
        (toldMinutes + (seconds - recorder.partStart) / 60) / minimum
      : undefined;
  // Minutterne, der mangler til minimum, inde i "Færdig". Rundet op, så den
  // aldrig lover for lidt, og den skifter højst én gang i minuttet.
  const minutesLeft =
    minimum !== null && minimumShare !== undefined
      ? Math.max(1, Math.ceil(minimum * (1 - minimumShare)))
      : undefined;
  // Måden at fortælle på kan skiftes ved et underemne i et emne, der følger
  // bogens måde (ikke ved et opfølgende spørgsmål).
  const canSwitchShape = shape !== null && topic?.shape === shape && !followUp && !waitingNow;
  // ?-knappen forklarer den måde, emnet fortælles på (TellingGuide): frit til
  // ét åbent spørgsmål (followUpMinutes) eller i tre underemner (topic.ideas).
  // Andre emner har ingen måde at forklare, og dér åbner knappen mini-guiden.
  const way = !topic ? null : minimum !== null ? 'open' : topic.ideas ? 'broad' : null;
  const main = current?.kind === 'main' ? current.main : current ? undefined : 0;
  const mainQuestion = main === undefined ? undefined : mains[main];
  // Et reservespørgsmål står i stedet for hovedspørgsmålet, med sine egne ledetråde.
  const reserveId = current?.kind === 'main' ? current.reserveId : undefined;
  const asking = followUp?.text ?? (reserveId ? current!.text : mainQuestion?.text);
  // Trinnets underemne i den hjælpende måde; ved et opfølgende spørgsmål intet.
  const subtopic = followUp || reserveId ? null : (mainQuestion?.subtopic ?? null);
  // "Hvis du går i stå": spørgsmålets egne ledetråde. Har et reservespørgsmål
  // eller et opfølgende spørgsmål ingen (fra før de fik dem), står der faste
  // for den slags spørgsmål.
  const ownPrompts = followUp
    ? followUp.prompts
    : reserveId
      ? (mainQuestion?.reserves.find((reserve) => reserve.id === reserveId)?.prompts ?? [])
      : (mainQuestion?.prompts ?? []);
  const prompts =
    ownPrompts.length > 0 || (!followUp && !reserveId)
      ? ownPrompts
      : STUCK_PROMPTS[followUp?.kind ?? 'reserve'].map((key) => t(key));
  // Til et åbent spørgsmål, man fortæller frit til (followUpMinutes), og til
  // de brede hovedspørgsmål (topic.ideas) er ledetrådene idéer til, hvad man
  // kan fortælle om, ikke hjælp til at svare.
  const ideas = (minimum !== null || topic?.ideas === true) && !followUp && !reserveId;
  const answered = answeredQuestions(told, mains.length);
  // Er spørgsmålet i overskriften ikke besvaret endnu, er det emnets næste,
  // og dets streg er halvt tonet. Efter de tre er det et ekstra spørgsmål.
  const fresh = followUp
    ? !told.some((answer) => answer.followUp?.id === followUp.id)
    : !answeredMains.has(main ?? 0);
  const extra = fresh && answered >= TOPIC_QUESTIONS;
  // Stregerne følger hovedspørgsmålene: streg i er fyldt, når hovedspørgsmål
  // i har svar, uanset rækkefølgen, og det trin, man er på, er halvt tonet.
  // Trin uden hovedspørgsmål (bogtyper uden katalog) fyldes af opfølgende
  // spørgsmål fra venstre.
  const spareDone = Math.max(0, answered - answeredMains.size);
  const filled = Array.from({ length: TOPIC_QUESTIONS }, (_, i) =>
    i < mains.length ? answeredMains.has(i) : i - mains.length < spareDone,
  );
  const step =
    !fresh || extra
      ? undefined
      : followUp
        ? filled.indexOf(false) + 1 || undefined
        : (main ?? 0) + 1;
  // Hvad spørgsmålet er: ekstra, eller slagsen for et opfølgende spørgsmål.
  const questionLabel = extra
    ? { long: t('interview.extraQuestion'), short: t('interview.extraQuestionShort') }
    : followUp
      ? { long: t(`interview.followUp.${followUp.kind}`), short: t(`interview.followUpShort.${followUp.kind}`) }
      : null;
  // "Et andet spørgsmål" skifter spørgsmålet med det samme til det næste i
  // samme trin, og forfra efter det sidste: ved et hovedspørgsmål uden svar
  // dets formuleringer (et valg gemmes) og så bankens reservespørgsmål til
  // det; ved et opfølgende spørgsmål de andre åbne. Man bliver på trinnet, så
  // stregerne over spørgsmålet ikke rykker.
  const alternatives: { ask: Ask; optionKey?: string }[] = followUp
    ? followUps.map((question) => ({ ask: question }))
    : main !== undefined && mainQuestion
      ? [
          ...(mainQuestion.options.length > 1
            ? mainQuestion.options.map((option) => ({
                ask: mainAsk(main, option.question),
                optionKey: option.key,
              }))
            : [{ ask: mainAsk(main, mainQuestion.text) }]),
          ...(answeredMains.has(main)
            ? []
            : mainQuestion.reserves.map((reserve) => ({ ask: reserveAsk(main, reserve.id, reserve.text) }))),
        ]
      : [];
  const position = alternatives.findIndex(({ ask }) =>
    followUp
      ? ask.id === followUp.id
      : reserveId
        ? ask.kind === 'main' && ask.reserveId === reserveId
        : ask.text === mainQuestion?.text,
  );
  function swapQuestion() {
    if (!topic) return;
    const { ask, optionKey } = alternatives[(position + 1) % alternatives.length]!;
    if (optionKey && ask.kind === 'main') {
      setChosen(mainAsk(ask.main, ''));
      choose.mutate({ topicKey: topic.key, optionKey, question: ask.main });
    } else setChosen(ask);
  }

  // Mens der ventes, hentes emnets spørgsmål og svar igen hvert tredje sekund,
  // og efter WAIT_MS gives der op.
  useEffect(() => {
    if (!waitingNow) return;
    const poll = setInterval(() => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.books.story(id, locale) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.books.answers(id, locale) });
    }, 3000);
    const stop = setTimeout(() => setTimedOut(true), WAIT_MS);
    return () => {
      clearInterval(poll);
      clearTimeout(stop);
    };
  }, [waitingNow, queryClient, id, locale]);

  // Uden et bestemt emne i adressen åbner interviewet, hvor der ligger en
  // kladde, så man kommer tilbage til den optagelse, man forlod. Har man nået
  // at skifte emne, før lageret svarer, bliver man, hvor man er.
  useEffect(() => {
    if (fromParam !== -1) return;
    let active = true;
    void latestDraftTopic(userId, bookId).then((key) => {
      const found = topics.findIndex((item) => item.key === key);
      if (active && found !== -1)
        setIndex((current) => (current === initialIndex ? found : current));
    });
    return () => {
      active = false;
    };
    // Kun når skærmen åbner.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ligger der en kladde til emnet, hentes den ind som en færdig optagelse.
  useEffect(() => {
    if (!topicKey) return;
    let active = true;
    const key = { userId, bookId, topicKey };
    void loadDraft(key).then((saved) => {
      if (!active || !saved) return;
      recorder.restore(saved, key);
      setRestored(true);
    });
    return () => {
      active = false;
    };
    // recorder skifter identitet ved hver render; restore ser selv på optagerens tilstand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, bookId, topicKey]);

  function reset() {
    recorder.reset();
    setRestored(false);
    setParked(false);
    setDetached(false);
    saveAudio.reset();
  }
  // Næste spørgsmål starter igen med mikrofonen. Man går videre til næste emne
  // uden svar og forfra, når de sidste er besvaret, så interviewet først er
  // færdigt, når alle emner har et svar. Emnet, der lige er svaret på, tæller
  // som besvaret, selvom listen ikke er hentet igen endnu. I runde 2 går man i
  // stedet til næste emne i bogens rækkefølge og forfra efter det sidste.
  const nextIndex = (() => {
    if (more) return (index + 1) % topics.length;
    const after = topics.map((_, j) => (index + 1 + j) % topics.length).slice(0, -1);
    return after.find((j) => topics[j]?.status !== 'done') ?? topics.length;
  })();
  function next() {
    goTo(nextIndex);
  }
  // Til et bestemt emne ("Skift emne" eller næste emne efter et svar).
  function goTo(to: number) {
    reset();
    resetQuestion();
    setIndex(to);
  }
  // "Skift emne" og pillen i toppen, også midt i en optagelse. Vælger man et
  // andet emne, mens optageren kører, er på pause eller står med en færdig
  // optagelse, lægges den til side som kladde (recorder.park) og hentes ind
  // igen, når man kommer tilbage til emnet. Vælger man det emne, man står i,
  // sker der ingenting med optagelsen.
  function changeTopic(to: number) {
    if (recording === 'idle') {
      goTo(to);
      return;
    }
    if (to === index) return;
    recorder.park();
    setRestored(false);
    // Den lukkede optager (krydset) hører til emnet, der forlades.
    setParked(false);
    setDetached(false);
    saveAudio.reset();
    resetQuestion();
    setIndex(to);
  }
  // "Fortæl mere" på slutskærmen: runde 2 fra emnet med mindst fortalt.
  function startMore() {
    reset();
    setEnoughAtStart(enough);
    setMore(true);
    resetQuestion();
    setIndex(moreStart(moreOrder()));
  }
  function resetQuestion() {
    setChosen(null);
    setWaiting(false);
    setTimedOut(false);
  }
  // Efter et gemt svar: er emnets tre trin besvaret, går man videre til
  // næste emne. Ellers bliver man på emnet ved næste hovedspørgsmål, eller,
  // når emnet ikke har flere, venter man på et opfølgende spørgsmål.
  // Uden spørgsmål (en kladde) er svaret gemt til det første hovedspørgsmål.
  function afterSave(question: Ask | undefined) {
    const asked = question ?? mainAsk(0, '');
    const saved = {
      text: '…',
      question: asked.kind === 'main' ? null : asked.text,
      questionIndex: asked.kind === 'main' ? asked.main : null,
    };
    // Venter en optagelse (et skrevet svar, mens optageren var lukket), bliver
    // man på emnet, og optagelsen nulstilles ikke, så den ikke slettes.
    if (parked) setDetached(true);
    else if (answeredQuestions([...told, saved], mains.length) >= TOPIC_QUESTIONS) {
      next();
      return;
    } else reset();
    resetQuestion();
    setJustAnswered((ids) => [...ids, asked.kind === 'main' ? `${topicKey}/main-${asked.main}` : asked.id]);
    const left = mains.some((_, i) => i !== (asked.kind === 'main' ? asked.main : -1) && !answeredMains.has(i));
    if (!left) setWaiting(true);
  }
  function save() {
    if (recorder.recording) saveRecording(recorder.recording);
  }
  // Krydset på optageren: optagelsen holder pause og venter.
  function park() {
    recorder.pause();
    setParked(true);
  }
  function saveRecording({ blob, durationMs }: Recording) {
    if (!topic) return;
    // En kladde fra et tidligere besøg, eller en optagelse, der ventede, mens
    // der blev gemt et skrevet svar, hører ikke til spørgsmålet, der står nu.
    const loose = restored || detached;
    saveAudio.mutate(
      {
        // En kladde fra et tidligere besøg kan være optaget til et andet
        // spørgsmål end det, der står nu, så den gemmes uden.
        input: {
          topicKey: topic.key,
          durationMs,
          followUpId: loose ? undefined : followUp?.id,
          questionIndex: loose ? undefined : main,
          reserveQuestionId: loose ? undefined : reserveId,
        },
        audio: blob,
      },
      { onSuccess: () => afterSave(loose ? undefined : current) },
    );
  }
  // Optager til spørgsmålet, der står nu. Taler man længere end et svar må
  // være, gemmes hver færdig del som et svar til samme spørgsmål, mens man
  // taler videre (useAnswerParts). Spørgsmålet holdes fast, så det ikke skifter
  // til det næste, når den første del står som svaret på det.
  function startRecording(offsetSeconds = 0) {
    if (!topic) return Promise.resolve(false);
    const key = { userId, bookId, topicKey: topic.key };
    const asked = current;
    const input = { topicKey: topic.key, followUpId: followUp?.id, questionIndex: main, reserveQuestionId: reserveId };
    return recorder.start(key, {
      offsetSeconds,
      onPart: (part) => {
        if (asked) setChosen(asked);
        void parts.add(key, part, input);
      },
    });
  }
  // Fortsæt på en kladde. To optagelser kan ikke sættes sammen til én fil i
  // browseren, så den gemte del gemmes som et svar, og optagelsen fortsætter som
  // et nyt svar til samme emne, med tiden, hvor den slap. Optagelsen starter med
  // det samme, og delen gemmes i baggrunden. Den ligger på enheden, til den er
  // gemt, så den ikke går tabt, hvis det fejler.
  async function continueDraft() {
    const saved = recorder.recording;
    if (!topic || !saved) return;
    // Åbnes mikrofonen ikke, bliver kladden stående, som den var.
    if (!(await startRecording(seconds))) return;
    setRestored(false);
    // En kladde fra et tidligere besøg kan være optaget til et andet spørgsmål
    // end det, der står nu, så den gemmes uden.
    void parts.add({ userId, bookId, topicKey: topic.key }, saved, { topicKey: topic.key });
  }
  // Emnet fjernes fra bogen. Listen bliver kortere, så samme plads viser
  // næste emne. Et valgt spørgsmål hørte til det sprungne emne, så det
  // nulstilles som ved "Skift emne".
  function skipTopic() {
    if (!topic) return;
    deleteTopicTextDrafts({ userId, bookId, topicKey: topic.key });
    reset();
    resetQuestion();
    skip.mutate({ topics: topics.filter((item) => item !== topic).map((item) => item.key) });
  }

  const done = topics.filter((item) => item.status === 'done').length;

  const writeCard =
    topic && (recording === 'idle' || parked) && writing ? (
      <WriteCard
        // Ét felt og én kladde pr. spørgsmål, så teksten ikke følger
        // med til det næste (#114).
        key={`${topic.key}/${(current ?? mainAsk(0, '')).id}`}
        id={id}
        draftKey={{ userId, bookId, topicKey: topic.key, question: (current ?? mainAsk(0, '')).id }}
        current={current ?? mainAsk(0, mains[0]?.text ?? '')}
        canContinue={told.length > 0}
        onSpeak={() => setWriting(false)}
        // Et skrevet svar følger samme regel som et lydsvar: man bliver på
        // emnet, til de tre spørgsmål er besvaret. Uden ny tekst går man
        // kun videre, når emnet allerede er færdigt.
        onDone={(saved) => {
          setWriting(false);
          if (saved) afterSave(current);
          else if (answered >= TOPIC_QUESTIONS && !parked) next();
        }}
      />
    ) : null;

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Headeren står fast øverst, så "Gem og luk" altid kan nås. */}
      <header className="sticky top-0 z-20 bg-base-100 pt-[env(safe-area-inset-top)]">
        <div
          className={`mx-auto flex h-16 items-center gap-3 px-4 sm:px-8 lg:px-12 ${STORY_WIDTH}`}
        >
          {/* På mobil er "Gem og luk" en rund knap med et kryds, samme sted og i
              samme stil som tilbage-knappen på de andre sider, så emnet kan stå
              på én linje. Fra sm står teksten ved krydset, på samme flade som
              tilbage-knappen (FlowBackBar i components/book/flow.tsx). */}
          <Link
            to={`/books/${id}/story`}
            aria-label={t('interview.close')}
            title={t('interview.close')}
            className="btn border-0 bg-base-200 hover:bg-base-300 btn-circle -ml-1 shrink-0 sm:hidden"
          >
            <XIcon className="size-5" />
          </Link>
          <Link
            to={`/books/${id}/story`}
            className="btn border-0 bg-base-200 hover:bg-base-300 -ml-1 shrink-0 gap-1.5 rounded-full pr-4 pl-3 text-[15px] font-medium whitespace-nowrap max-sm:hidden"
          >
            <XIcon className="size-5" />
            {t('interview.close')}
          </Link>
          <div className="flex min-w-0 flex-1 justify-center">
            {topic && (
              // Emnet og hvor langt man er i bogen. Stregerne for spørgsmålet i
              // emnet står over spørgsmålet, så de ikke blandes med emnetælleren.
              // Pillen er en knap, der åbner bogens emner ligesom "Skift emne"
              // (TopicSheet), når der er flere emner. Som "Skift emne" venter
              // den, til optagelsen er gemt eller slettet. Uden kant, som alle
              // knapper (docs/STYLEGUIDE.md).
              <button
                type="button"
                onClick={() => setPickingTopic(true)}
                disabled={
                  topics.length < 2 || recording !== 'idle' || saving || choose.isPending || skipping
                }
                title={t('interview.changeTopic')}
                aria-haspopup="dialog"
                className="flex min-w-0 items-center gap-2.5 rounded-full bg-base-200 py-1 pr-1 pl-4 text-[15px] font-medium transition-colors enabled:cursor-pointer enabled:hover:bg-base-300"
              >
                <span className="truncate">{topic.title}</span>
                {/* Tælleren i sin egen lille pille, så den ikke læses som en del af titlen. */}
                <span className="flex shrink-0 items-center gap-1 whitespace-pre rounded-full bg-base-300/40 py-0.5 pr-1.5 pl-2.5 text-13 tabular-nums">
                  <span className="sm:hidden">
                    {t('interview.topicShort', { current: index + 1, total: topics.length })}
                  </span>
                  <span className="max-sm:hidden">
                    {t('interview.topic', { current: index + 1, total: topics.length })}
                  </span>
                  {/* Pilen viser, at pillen åbner listen med emner. */}
                  {topics.length > 1 && <ChevronDownIcon className="size-4" />}
                </span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => (way ? setHelping(true) : setParams({ guide: '1' }, { replace: true }))}
            aria-label={t('interview.howItWorks')}
            title={t('interview.howItWorks')}
            className="btn border-0 bg-base-200 hover:bg-base-300 btn-circle -mr-1 sv-muted"
          >
            <HelpIcon className="size-5" />
          </button>
        </div>
      </header>

      {/* Rammen er lige så bred som overblikket, men spørgsmålet og svaret står
          i en læsevenlig kolonne i midten. */}
      <main className={`mx-auto flex w-full flex-1 flex-col px-4 sm:px-8 lg:px-12 ${STORY_WIDTH}`}>
        {topic ? (
          <section
            key={topic.key}
            className="sv-step-in mx-auto mt-4 flex w-full max-w-3xl flex-col sm:mt-8 max-sm:short:mt-2 lg:mt-14 lg:short:mt-6"
          >
            {/* Efter et gemt svar venter emnet på sit næste spørgsmål. */}
            {waitingNow ? (
              <div role="status" className="flex flex-col gap-4">
                <p className="sv-eyebrow">{t('interview.waitingEyebrow', { done: answered, total: TOPIC_QUESTIONS })}</p>
                <h1 className="sv-display text-[32px] leading-tight max-sm:short:text-[26px] lg:text-5xl lg:short:text-4xl">{t('interview.waitingTitle')}</h1>
                <p className="text-[17px] leading-relaxed sv-muted">{t('interview.waitingLead')}</p>
                <progress className="progress progress-accent h-1.5 w-full max-w-xs" aria-hidden />
              </div>
            ) : (
              <>
                {/* Kom der ikke et nyt spørgsmål, står emnets eget spørgsmål. */}
                {waiting && timedOut && !current && (
                  <p className="mb-4 text-[17px] leading-relaxed sv-muted">{t('interview.waitingGaveUp')}</p>
                )}
                {/* Over spørgsmålet: stregerne for emnets spørgsmål (besvarede
                    fyldt, det man er på halvt tonet) og samme tal i ord, som i
                    "Dine svar", og hvad spørgsmålet er: en opfølgning på ens
                    svar eller et ekstra. "Passer ikke?" står diskret ud for
                    det, så man kan sige fra, uden at det fylder som en knap. */}
                {/* Rækken står kun, når der er noget i den: i et emne, man
                    fortæller frit til, er der hverken streger eller mærke ved
                    emnets eget spørgsmål, og så skal den ikke give luft. */}
                <div
                  className={`mb-3 items-center justify-between gap-4 max-sm:short:mb-2 ${
                    (minimum === null && !extra) || questionLabel || followUp ? 'flex' : 'hidden'
                  }`}
                >
                  <p className="sv-eyebrow flex min-w-0 items-center gap-2.5 whitespace-nowrap">
                    {/* Et emne, man fortæller frit til (followUpMinutes), har
                        ét spørgsmål og ikke tre trin. Hvor langt der er til
                        minimum, står som ringen om "Færdig" i optageren. */}
                    {/* Efter emnets tre trin står kun mærket: stregerne og
                        "3 af 3" siger intet om et ekstra spørgsmål. */}
                    {minimum === null && !extra && (
                      <>
                        <TopicBar answered={answered} current={step} filled={filled} />
                        <span className="sr-only">
                          {t('interview.waitingEyebrow', { done: answered, total: TOPIC_QUESTIONS })}
                        </span>
                      </>
                    )}
                    {/* Kort, så det står på én linje: "2 af 3 · Uddyb" på en
                        smal telefon og den længere slags fra sm. */}
                    <span aria-hidden={!questionLabel && !subtopic} className="flex min-w-0 items-center gap-2">
                      {/* Trinnet, man er på ("2 af 3"), ellers hvor mange der er besvaret. */}
                      {minimum === null && !extra && (
                        <span aria-hidden>
                          {t('interview.answeredShort', { done: step ?? answered, total: TOPIC_QUESTIONS })}
                        </span>
                      )}
                      {/* Trinnets underemne i den hjælpende måde ("1 af 3 ·
                          Dine allerførste år"); spørgsmålet står under som
                          overskrift. */}
                      {subtopic && (
                        <span className="min-w-0 truncate">
                          <span aria-hidden>{'· '}</span>
                          {subtopic}
                        </span>
                      )}
                      {/* Slags spørgsmål som et lille mærke ved siden af trinnet. */}
                      {questionLabel && (
                        <span className="badge badge-soft badge-sm font-bold normal-case tracking-normal">
                          <span className="sm:hidden">{questionLabel.short}</span>
                          <span className="max-sm:hidden">{questionLabel.long}</span>
                        </span>
                      )}
                    </span>
                  </p>
                  {/* Kun et åbent spørgsmål kan meldes, ikke et besvaret, man
                      fortæller mere til. */}
                  {followUp && recording === 'idle' && !writing && followUps.some((q) => q.id === followUp.id) && (
                    <button
                      type="button"
                      onClick={() => setReporting(followUp)}
                      className="shrink-0 text-sm sv-muted underline-offset-4 hover:underline"
                    >
                      {t('interview.report.open')}
                    </button>
                  )}
                </div>
                {/* På en lav telefon (højst 800 px høj, se short i index.css)
                    er spørgsmålet, ledetrådene og handlingerne i bunden mindre
                    og står tættere, så der er plads til det hele. */}
                <h1
                  id="interview-question"
                  className="sv-display text-[26px] leading-tight max-sm:short:text-[22px] sm:text-[32px] lg:text-4xl lg:short:text-3xl"
                >
                  {asking}
                </h1>
              </>
            )}

            {/* Ledetrådene er hjælp, ikke en tjekliste: man fortæller frit og
                kigger herned, hvis man går i stå. En boks holder dem adskilt
                fra spørgsmålet. På mobil går den helt ud til kanterne (-mx-4
                ophæver sidens margen), så den ikke fylder i bredden. De skifter med spørgsmålet og hører til
                hovedspørgsmålet, så en opfølgning står uden. */}
            {!waitingNow && prompts.length > 0 && (
              <section
                aria-labelledby="ledetraade"
                className="-mx-4 mt-6 border-y border-base-300 bg-base-200 px-4 py-4 sm:mx-0 sm:mt-8 sm:rounded-box sm:border sm:px-5 sm:py-5 max-sm:short:mt-4 lg:mt-10 lg:px-7 lg:py-6 lg:short:mt-6 lg:short:py-4"
              >
                {ideas ? (
                  <>
                    <h2 id="ledetraade" className="mb-3 text-[15px] font-medium sv-muted">
                      {t('interview.ideasTitle')}
                    </h2>
                    <Ideas key={asking} prompts={prompts} paged={mobile} />
                  </>
                ) : (
                  <>
                    <h2 id="ledetraade" className="sv-eyebrow mb-4 max-sm:short:mb-3">
                      {t('interview.promptsTitle')}
                    </h2>
                    <ul className="flex list-disc flex-col gap-2 pl-5 text-[17px] leading-snug marker:text-primary max-sm:short:gap-1.5 max-sm:short:text-[15px] sm:gap-3 sm:text-[19px]">
                      {prompts.map((prompt) => (
                        <li key={prompt}>{prompt}</li>
                      ))}
                    </ul>
                  </>
                )}
              </section>
            )}

            {/* Man bestemmer selv retningen: et andet spørgsmål eller et andet
                emne, så længe man ikke er i gang med at svare. "Et andet
                spørgsmål" skifter spørgsmålet i samme trin (alternatives). Uden
                svar kan emnet springes over, og "Skift emne" viser bogens emner,
                hvor langt man er med hvert, og går til det, man vælger, uden at
                gemme noget. I en bog med to måder at fortælle på står knappen,
                der skifter måde, først: ved et underemne i et emne, der følger
                bogens måde. Et emne, der er låst til den anden måde, har
                allerede den, knappen ville skifte til. Rækken står der også,
                mens man optager, og måden kan skiftes. Et andet spørgsmål, at
                springe emnet over og "Skift emne" venter, til optagelsen er
                gemt eller kasseret, så man bliver ved det, man er i gang med. */}
            {!writing &&
              (canSwitchShape || alternatives.length > 1 || topic.skippable || topics.length > 1) && (
              <div className="mt-5 flex flex-wrap gap-2 lg:mt-6">
                {canSwitchShape && (
                  <button
                    type="button"
                    onClick={() => setSwitchingTo(otherShape)}
                    disabled={saving || choose.isPending || skipping}
                    className="btn btn-ghost gap-2 text-[15px] font-medium"
                  >
                    <SwitchIcon className="size-4" />
                    {t(`interview.shape.${otherShape}.button`)}
                  </button>
                )}
                {alternatives.length > 1 && (
                  <button
                    type="button"
                    onClick={swapQuestion}
                    disabled={recording !== 'idle' || choose.isPending || skipping}
                    className="btn btn-ghost gap-2 text-[15px] font-medium"
                  >
                    <RetryIcon className="size-4" />
                    {t('interview.swap')}
                  </button>
                )}
                {topic.skippable && (
                  <button
                    type="button"
                    onClick={skipTopic}
                    disabled={recording !== 'idle' || choose.isPending || skipping}
                    className="btn btn-ghost gap-2 text-[15px] font-medium"
                  >
                    <ChevronRightIcon className="size-4" />
                    {t('interview.skip')}
                  </button>
                )}
                {topics.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setPickingTopic(true)}
                    disabled={recording !== 'idle' || saving || choose.isPending || skipping}
                    className="btn btn-ghost gap-2 text-[15px] font-medium"
                  >
                    <ListIcon className="size-4" />
                    {t('interview.changeTopic')}
                  </button>
                )}
              </div>
            )}
            {(choose.isError || skip.isError) && (
              <div role="alert" className="alert alert-error alert-soft mt-4 text-[15px]">
                {t('flow.error')}
              </div>
            )}
          </section>
        ) : (
          <Finished
            id={id}
            topics={done}
            total={topics.length}
            answers={answerCount}
            enough={enough}
            onMore={startMore}
          />
        )}
      </main>

      {/* Handlingerne står fast nederst på en sandfarvet bund, så de kan nås,
          uanset hvor langt svaret er. */}
      {topic && (
        <div className={`sticky bottom-0 mt-10 lg:short:mt-6 border-t border-base-300 bg-base-200 pb-[max(1.5rem,env(safe-area-inset-bottom))] max-sm:short:mt-6 max-sm:short:pb-[max(0.75rem,env(safe-area-inset-bottom))] ${FADE_ABOVE}`}>
          <div
            className={`mx-auto flex flex-col items-center gap-3 px-4 pt-5 max-sm:short:pt-3 sm:px-8 lg:px-12 ${STORY_WIDTH}`}
          >
            {recorder.micLost && <MicLostDialog onClose={recorder.dismissMicLost} />}
            {(recorder.error || saveFailed) && (
              <div
                role="alert"
                className="alert alert-error alert-soft max-w-3xl text-[15px]"
              >
                {t(
                  saveFailed
                    ? 'interview.saveError'
                    : recorder.error === 'denied'
                      ? 'interview.micDenied'
                      : 'interview.micFailed',
                )}
              </div>
            )}

            {parts.failed && (
              <div
                role="alert"
                className="alert alert-error alert-soft max-w-3xl text-[15px]"
              >
                <span>{t('interview.draftPartError')}</span>
                <button type="button" onClick={parts.retry} className="btn btn-sm">
                  {t('interview.retry')}
                </button>
              </div>
            )}

            {(recording === 'recording' || recording === 'paused') && !parked && (
              <RecordingCard
                analyser={recorder.analyser}
                seconds={seconds}
                paused={recording === 'paused'}
                onPause={recorder.pause}
                onResume={recorder.resume}
                onRestart={recorder.discard}
                // "Færdig" stopper optagelsen og gemmer lyden, når den er klar.
                onFinish={() => recorder.stop(saveRecording)}
                progress={minimumShare}
                minutesLeft={minutesLeft}
                onClose={park}
              />
            )}

            {/* Lukket optager: samme bund som før optagelsen, men midten er
                "Fortsæt", der åbner optagelsen igen, så den ikke kan
                overskrives af en ny. Skriv virker også: et skrevet svar gemmes,
                uden at optagelsen slettes (afterSave). */}
            {parked && recording !== 'idle' && !writing && (
              <div className={SLOTS}>
                <ToldButton answers={told} goal={topicGoal} onOpen={() => setShowTold(true)} />
                <button type="button" onClick={() => setParked(false)} className={`${SLOT} ${MAIN_SLOT}`}>
                  <span className={`${MAIN_CIRCLE} bg-accent text-accent-content shadow-[0_12px_30px_-12px_rgba(24,216,182,0.8)] group-hover:brightness-95`}>
                    <MicIcon className={MAIN_ICON} />
                  </span>
                  <span className={MAIN_LABEL}>{t('interview.resume')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWriting(true)}
                  aria-label={t('interview.writeInstead')}
                  className={`${SLOT} ${SIDE_SLOT}`}
                >
                  <span className={SIDE_CIRCLE}>
                    <KeyboardIcon className="size-5" />
                  </span>
                  <span className={SIDE_LABEL}>{t('interview.write')}</span>
                </button>
              </div>
            )}

            {/* Tre faste pladser som i en kamera-app: det fortalte til
                venstre, mikrofonen i midten og skriv til højre. At skrive er et
                sekundært valg, så knappen er lille. Hver plads er ét trykfelt:
                cirklen og teksten under den. */}
            {recording === 'idle' && !writing && (
              <div className={SLOTS}>
                <ToldButton answers={told} goal={topicGoal} onOpen={() => setShowTold(true)} />
                <button
                  type="button"
                  onClick={() => void startRecording()}
                  className={`${SLOT} ${MAIN_SLOT}`}
                >
                  <span className={`${MAIN_CIRCLE} bg-accent text-accent-content shadow-[0_12px_30px_-12px_rgba(24,216,182,0.8)] group-hover:brightness-95`}>
                    <MicIcon className={MAIN_ICON} />
                  </span>
                  <span className={MAIN_LABEL}>{t('interview.record')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWriting(true)}
                  aria-label={t('interview.writeInstead')}
                  className={`${SLOT} ${SIDE_SLOT}`}
                >
                  <span className={SIDE_CIRCLE}>
                    <KeyboardIcon className="size-5" />
                  </span>
                  <span className={SIDE_LABEL}>{t('interview.write')}</span>
                </button>
              </div>
            )}

            {!mobile && writeCard}

            {/* En kladde fra et tidligere besøg står som en optagelse på pause,
                med "Fra sidst" i stedet for "På pause". */}
            {recording === 'recorded' && restored && !saving && !parked && (
              <>
                <RecordingCard
                  analyser={null}
                  seconds={seconds}
                  paused
                  pausedLabel={t('interview.draftShort')}
                  onPause={() => undefined}
                  onResume={() => void continueDraft()}
                  onRestart={reset}
                  onFinish={save}
                  progress={minimumShare}
                  minutesLeft={minutesLeft}
                  onClose={park}
                />
              </>
            )}

            {/* Lyden gemmes af sig selv efter "Færdig". Fejler det,
                kan man prøve igen eller optage forfra. */}
            {recording === 'recorded' && !(restored && !saving) && (
              <div className="flex w-full flex-col items-center gap-3 py-2" aria-live="polite">
                {saving ? (
                  <SavingAnswer />
                ) : (
                  <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
                    <button
                      type="button"
                      onClick={reset}
                      className="btn btn-ghost btn-lg text-base font-medium"
                    >
                      {t('interview.redo')}
                    </button>
                    <button
                      type="button"
                      onClick={save}
                      className="btn btn-primary btn-lg rounded-full px-10 text-lg font-medium"
                    >
                      {t('interview.save')}
                    </button>
                  </div>
                )}
              </div>
            )}

          </div>
        </div>
      )}
      {mobile && writeCard && (
        <WriteLayer question={asking ?? ''} prompts={prompts} ideas={ideas}>
          {writeCard}
        </WriteLayer>
      )}
      {pickingTopic && (
        <TopicSheet
          topics={topics}
          answerTopics={answerTopics}
          current={index}
          onChoose={changeTopic}
          onClose={() => setPickingTopic(false)}
        />
      )}
      {switchingTo && topic && (
        <ShapeSheet
          to={switchingTo}
          // Emnet har svar og beholder sin måde.
          startedTopic={topic.status === 'done' ? topic.title : null}
          pending={setShape.isPending}
          failed={setShape.isError}
          onConfirm={(done) =>
            setShape.mutate(switchingTo, {
              onSuccess: () => {
                // Det valgte spørgsmål hører til den gamle måde.
                setChosen(null);
                done();
              },
            })
          }
          onClose={() => {
            setShape.reset();
            setSwitchingTo(null);
          }}
        />
      )}
      {reporting && (
        <ReportSheet
          question={reporting.text}
          onSend={(reason, note) => {
            report.mutate({ followUpId: reporting.id, input: { reason, note } });
            // Det meldte spørgsmål står ikke længere som overskrift.
            if (followUp?.id === reporting.id) setChosen(null);
          }}
          onClose={() => setReporting(null)}
        />
      )}
      {showTold && topic && (
        <ToldSheet
          id={id}
          topic={topic}
          mains={mains.map((question) => question.text)}
          answers={told}
          open={
            nextMain === -1
              ? followUps
              : mains.flatMap((question, i) => (answeredMains.has(i) ? [] : [mainAsk(i, question.text)]))
          }
          editable={editable}
          // "Fortæl mere" ved et tidligere spørgsmål gør det til det, man
          // svarer på, både i arket og som overskrift, så mikrofonen og
          // teksten hører til det.
          onPick={setChosen}
          onClose={() => setShowTold(false)}
        />
      )}
      {way && (
        <TellingGuide
          open={helping}
          onClose={() => setHelping(false)}
          way={way}
          minimum={minimum}
          canSwitch={shape !== null && topic?.shape === shape}
        />
      )}
      <InterviewGuide />
      <VoiceConsentDialog bookId={id} open={askVoice} onDone={voiceAnswered} />
    </div>
  );
}

// Alle emner er fortalt (designet I5): man kan gå svarene igennem først eller
// samle bogen med det samme.
function Finished({
  id,
  topics,
  total,
  answers,
  enough,
  onMore,
}: {
  id: string;
  topics: number;
  total: number;
  answers: number;
  // Alle emner har et svar, men bogen er måske ikke fuld nok endnu
  // (enoughForBook). Så kan den ikke samles herfra.
  enough: boolean;
  // Starter runde 2 ("Fortæl mere").
  onMore: () => void;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const start = useStartFacts(id);
  return (
    <section className="sv-step-in mx-auto mt-14 flex w-full max-w-2xl flex-col items-center pb-16 text-center lg:mt-20 lg:short:mt-6">
      <span className="flex size-20 items-center justify-center rounded-full bg-primary text-primary-content">
        <CheckIcon className="size-10" />
      </span>
      <h1 className="sv-display mt-7 text-[32px] leading-tight lg:text-5xl lg:short:text-4xl">
        {t(enough ? 'interview.done' : 'interview.doneMore')}
      </h1>
      <p className="mt-3 text-[17px] leading-relaxed sv-muted lg:text-xl">
        {t('interview.doneLead', { topics, total })}
      </p>
      <p className="mt-1 text-[15px] sv-muted">{t('interview.doneStats', { topics, answers })}</p>
      <div className="mt-10 flex w-full flex-col items-center gap-5 rounded-3xl border border-base-300 bg-base-200 p-6 sm:p-8 lg:short:p-6">
        <div className="flex flex-col gap-1.5">
          <p className="text-[19px] font-bold">
            {t(enough ? 'interview.reviewTitle' : 'interview.moreTitle')}
          </p>
          <p className="text-[17px] leading-relaxed sv-muted">
            {t(enough ? 'interview.reviewLead' : 'interview.moreLead')}
          </p>
        </div>
        {start.isError && <FormError>{t('facts.startError')}</FormError>}
        <div className="flex w-full flex-col items-center gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-center sm:gap-5">
          {/* Under mærket er "Fortæl mere" vejen videre; over det er det et tilbud. */}
          {!enough && (
            <button
              type="button"
              onClick={onMore}
              className="btn btn-primary btn-lg w-full rounded-full px-10 text-lg font-medium sm:w-auto"
            >
              <MicIcon className="size-5" />
              {t('interview.tellMore')}
            </button>
          )}
          <Link
            to={`/books/${id}/answers`}
            className={
              enough
                ? 'btn btn-primary btn-lg w-full rounded-full px-10 text-lg font-medium sm:w-auto'
                : 'btn btn-ghost btn-lg text-base font-medium'
            }
          >
            {t('interview.reviewAnswers')}
          </Link>
          {enough && (
            <button
              type="button"
              onClick={() =>
                start.mutate(undefined, { onSuccess: () => navigate(`/books/${id}/facts`) })
              }
              disabled={start.isPending}
              className="btn btn-ghost btn-lg text-base font-medium"
            >
              {start.isPending && <span className="loading loading-spinner loading-sm" />}
              {t('interview.buildNow')}
            </button>
          )}
          {enough && (
            <button
              type="button"
              onClick={onMore}
              className="btn btn-ghost btn-lg text-base font-medium"
            >
              {t('interview.tellMore')}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

// Venstre plads i bunden: en ring, der fyldes efter, hvor meget der er fortalt
// under emnet mod det vejledende mål, med antallet af svar. Et tryk løfter det,
// man har fortalt, op fra bunden (ToldSheet), hvor det kan ses og rettes.
// Uden svar står en dæmpet, tom ring, der ikke kan trykkes, så bunden ser ens
// ud fra første spørgsmål og fyldes, når det første svar er gemt.

function ToldButton({
  answers,
  goal,
  onOpen,
}: {
  answers: Answer[];
  // Emnets mål i minutter (topicEnoughMinutes).
  goal: number;
  onOpen: () => void;
}) {
  const { t } = useI18n();
  const minutes = topicMinutes(answers);
  const written = answers.every((answer) => answer.kind === 'text');
  if (answers.length === 0)
    return (
      <span
        role="img"
        aria-label={t('interview.toldNone')}
        className={`flex flex-col items-center px-2 py-1 opacity-60 ${SIDE_SLOT}`}
      >
        <span className="flex size-12 items-center justify-center rounded-full border border-base-300 bg-base-100">
          <TopicRing minutes={0} written={false} goal={goal} />
        </span>
        <span className={SIDE_LABEL}>{t('interview.toldShort')}</span>
      </span>
    );
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      aria-label={t('interview.toldCount', { count: answers.length })}
      className={`${SLOT} ${SIDE_SLOT}`}
    >
      <span className={SIDE_CIRCLE}>
        <TopicRing minutes={minutes} written={written} goal={goal} />
        <span className="badge badge-primary badge-sm absolute -top-1 -right-1 min-w-5 px-1 font-bold">
          {answers.length}
        </span>
      </span>
      <span className={SIDE_LABEL}>{t('interview.toldShort')}</span>
    </button>
  );
}

// Det, man har fortalt under emnet, i et ark fra bunden: øverst emnet, så
// tråden med de tidligere spørgsmål og deres svar, og nederst de spørgsmål,
// der ikke er fortalt om endnu. Arket har intet tekstfelt; at skrive sker i
// bunden af interviewet (WriteCard). Rettelser sker ét sted, i "Dine svar".
function ToldSheet({
  id,
  topic,
  mains,
  answers,
  open: unanswered,
  editable,
  onPick,
  onClose,
}: {
  id: string;
  topic: BookStory['topics'][number];
  // Teksten til hvert af emnets hovedspørgsmål.
  mains: string[];
  answers: Answer[];
  // Emnets spørgsmål, der ikke er fortalt om endnu: hovedspørgsmålene uden
  // svar, eller, når de er besvaret, de opfølgende. Står nederst, når arket er
  // åbnet fra "Fortalt".
  open: Ask[];
  // Svarene kan slettes. Kopier kan man altid.
  editable: boolean;
  // Vælger et spørgsmål som det, man svarer på.
  onPick: (question: Ask) => void;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  // Det svar, der er foldet ud.
  const [open, setOpen] = useState<string | null>(null);
  // Svarene samlet under det spørgsmål, de svarer på, i den rækkefølge
  // spørgsmålene først blev besvaret. pick er hovedspørgsmålet eller det
  // opfølgende, og undefined, når en ældre api ikke har sendt det opfølgende med.
  const groups: { question: string; answers: Answer[] }[] = [];
  for (const answer of answers) {
    const main = mainQuestionOf(answer);
    const pick = answer.followUp ?? (main === null ? undefined : answerMainAsk(answer, main, mains[main] ?? ''));
    const asked = pick?.text || answer.question || '';
    const group = groups.find((item) => item.question === asked);
    if (group) group.answers.push(answer);
    else groups.push({ question: asked, answers: [answer] });
  }
  const drag = useDragToClose(() => ref.current?.close());
  // Kopier og slet står ved svaret, når musen er over det, som i "Dine svar".
  // Uden mus rettes og slettes der i "Dine svar".
  const touch = useMedia('(hover: none)');
  const queryClient = useQueryClient();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Answer | null>(null);
  const remove = useUpdateAnswer(id);

  function copy(answer: Answer) {
    void navigator.clipboard.writeText((answer.text ?? '').trim()).then(() => {
      setCopiedId(answer.id);
      window.setTimeout(() => setCopiedId((current) => (current === answer.id ? null : current)), 1600);
    });
  }
  // Et tomt svar er et slettet svar (UpdateAnswerSchema). Emnets status kan
  // ændre sig, så historien hentes også igen.
  function confirmDelete(answer: Answer) {
    remove.mutate(
      { answerId: answer.id, input: { text: '' } },
      {
        onSuccess: () => {
          setDeleting(null);
          void queryClient.invalidateQueries({ queryKey: queryKeys.books.story(id, locale) });
        },
      },
    );
  }
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  // Det nyeste står nederst, så listen rulles derned, når arket åbner.
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [answers.length]);

  return (
    <dialog ref={ref} className="modal modal-bottom" aria-labelledby="told-title" onClose={onClose}>
      {/* På mobil står arket i fast højde, så der er plads til svarene: 90 %
          af skærmen, men højst 44rem, så det på en lang telefon fylder en
          mindre del af skærmen. Fra sm følger det indholdet op til 85 %. */}
      <motion.div {...drag.sheet} className="modal-box mx-auto flex h-[min(90dvh,44rem)] max-h-[calc(100dvh-env(safe-area-inset-top)-0.75rem)] w-full max-w-3xl flex-col bg-base-100 p-0 pb-[env(safe-area-inset-bottom)] sm:h-auto sm:max-h-[85dvh]">
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="flex justify-center pb-1 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        {/* Titlen får fokus, når arket åbner, så luk-knappen ikke står med
            en fokusring, og skærmlæseren begynder ved emnet. */}
        <div className="flex items-center gap-3 border-b border-base-300 px-5 pt-3 pb-3 sm:px-6 sm:pt-6 sm:pb-4 lg:px-8">
          <h2
            id="told-title"
            tabIndex={-1}
            autoFocus
            className="min-w-0 flex-1 text-[19px] font-bold leading-tight outline-none sm:text-[22px]"
          >
            {topic.title}
          </h2>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label={t('interview.toldClose')}
            className="btn btn-circle btn-sm -mr-1 shrink-0 border-0 bg-base-200 hover:bg-base-300 sm:btn-md"
          >
            <XIcon className="size-5" />
          </button>
        </div>
        {answers.length > 0 && (
          <div
            ref={list}
            className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4 text-base leading-relaxed sm:gap-5 sm:px-6 sm:py-5 sm:text-[17px] lg:px-8"
          >
            {/* Én linje, også på en smal telefon: på mobil er "Ret i Dine
                svar" kun blyanten (navnet står som tip og for skærmlæsere). */}
            <div className="flex items-center justify-between gap-3">
              <h3 className="sv-eyebrow flex min-w-0 items-center gap-2 whitespace-nowrap">
                {t('interview.toldTitle')}
                <span className="badge badge-soft badge-sm font-bold tracking-normal">{answers.length}</span>
              </h3>
              <Link
                to={`/books/${id}/answers/${topic.key}`}
                aria-label={t('interview.toldEdit')}
                title={t('interview.toldEdit')}
                className="btn btn-ghost btn-sm -mr-2 shrink-0 gap-1.5 text-[15px] font-medium max-sm:btn-circle"
              >
                <PencilIcon className="size-4" />
                <span className="max-sm:hidden">{t('interview.toldEdit')}</span>
              </Link>
            </div>
            {/* Samme tråd som i "Dine svar": spørgsmålet med sit mærke og
                under det svarene med mikrofon (indtalt) eller blyant
                (skrevet). Svarene står sammenfoldet til to linjer, så
                spørgsmålene kan ses, uden at teksten fylder arket. Et tryk
                folder ét ud ad gangen. */}
            <div className="flex flex-col">
              {groups.map((group, g) => (
                <div key={group.question} className={g > 0 ? 'mt-2 border-t border-base-300 pt-5' : ''}>
                  <ThreadRow kind="question" line>
                    <h4 className="pt-1 pb-3 font-bold leading-snug">{group.question}</h4>
                  </ThreadRow>
                  {group.answers.map((answer, a) => (
                    <ThreadRow
                      key={answer.id}
                      kind={answer.kind === 'text' ? 'text' : 'voice'}
                      line={a < group.answers.length - 1}
                    >
                      <div className="group relative">
                        <FoldedAnswer
                          text={answer.failed ? null : answer.text}
                          open={open === answer.id}
                          onToggle={() => setOpen(open === answer.id ? null : answer.id)}
                          head={
                            <span>
                              {answerSource(answer, t, locale)}
                              {copiedId === answer.id && (
                                <span role="status" className="font-medium text-base-content">
                                  {' · '}
                                  {t('answers.copied')}
                                </span>
                              )}
                            </span>
                          }
                        >
                          {answer.failed ? (
                            <span className="text-error">{t('answers.failedShort')}</span>
                          ) : (
                            <span className="flex items-center gap-2 sv-muted">
                              <span className="loading loading-spinner loading-sm" />
                              {t('answers.transcribing')}
                            </span>
                          )}
                        </FoldedAnswer>
                        {/* Uden for foldeknappen, så et tryk ikke folder svaret ud. */}
                        {!touch && answer.text && (
                          <div className="absolute top-0 right-6 flex items-center">
                            <button
                              type="button"
                              onClick={() => copy(answer)}
                              aria-label={t('answers.copy', { n: answers.indexOf(answer) + 1 })}
                              data-tip={t(copiedId === answer.id ? 'answers.copied' : 'answers.copyShort')}
                              className={`tooltip ${HOVER_ACTION} ${copiedId === answer.id ? 'opacity-100' : ''}`}
                            >
                              {copiedId === answer.id ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
                            </button>
                            {editable && (
                              <button
                                type="button"
                                onClick={() => setDeleting(answer)}
                                aria-label={t('answers.delete', { n: answers.indexOf(answer) + 1 })}
                                data-tip={t('answers.deleteShort')}
                                className={`tooltip ${HOVER_ACTION} hover:text-error`}
                              >
                                <TrashIcon className="size-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </ThreadRow>
                  ))}
                </div>
              ))}
            </div>
            {/* Det, der ikke er fortalt om endnu. Et tryk gør spørgsmålet til
                overskriften i interviewet og lukker arket. */}
            {unanswered.length > 0 && (
              <div className="flex flex-col gap-2 border-t border-base-300 pt-5">
                <h3 className="sv-eyebrow">{t('interview.toldOpen')}</h3>
                <ul className="flex flex-col gap-2">
                  {unanswered.map((question) => (
                    <li key={question.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onPick(question);
                          ref.current?.close();
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl border border-base-300 bg-base-100 px-4 py-3 text-left transition-colors hover:border-base-content/20 hover:bg-base-200"
                      >
                        <span className="min-w-0 flex-1 font-bold leading-snug">{question.text}</span>
                        <MicIcon className="size-4 shrink-0 sv-muted" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('interview.toldClose')}</button>
      </form>
      {deleting && (
        <DeleteAnswerDialog
          text={(deleting.text ?? '').trim()}
          pending={remove.isPending}
          failed={remove.isError}
          onConfirm={() => confirmDelete(deleting)}
          onClose={() => {
            setDeleting(null);
            remove.reset();
          }}
        />
      )}
    </dialog>
  );
}

// Idéerne til et åbent spørgsmål ("Til inspiration"). De er kun til at læse:
// man fortæller med stemmen og trykker ikke på dem. På mobil står der højst
// IDEAS_AT_A_TIME ad gangen, så boksen ikke skubber resten af siden ned, og
// knappen nederst til højre skifter til de næste; efter de sidste kommer de
// første igen. De deles ligeligt, så sidste omgang ikke står med en enkelt idé.
const IDEAS_AT_A_TIME = 5;

function Ideas({ prompts, paged }: { prompts: string[]; paged: boolean }) {
  const { t } = useI18n();
  const [turn, setTurn] = useState(0);
  const turns = paged ? Math.ceil(prompts.length / IDEAS_AT_A_TIME) : 1;
  const size = Math.ceil(prompts.length / turns);
  // Bliver skærmen bred, mens man er på en senere omgang, er der kun én.
  const shown = turn % turns;
  const pages = Array.from({ length: turns }, (_, i) => prompts.slice(i * size, (i + 1) * size));
  return (
    <div className="flex items-end gap-2">
      {/* Alle omgange står oven på hinanden i samme celle, og kun den viste
          er synlig. Feltet er så altid lige så højt som den højeste omgang og
          skifter ikke størrelse, når man trykker videre. */}
      <div className="grid min-w-0 flex-1">
        {pages.map((page, i) => (
          <ul
            key={i}
            aria-hidden={i !== shown}
            className={`col-start-1 row-start-1 flex flex-wrap content-start gap-1.5 ${i === shown ? '' : 'invisible'}`}
          >
            {page.map((prompt) => (
              <li key={prompt} className="rounded-3xl bg-base-100 px-3.5 py-1.5 text-[15px] leading-snug">
                {prompt}
              </li>
            ))}
          </ul>
        ))}
      </div>
      {turns > 1 && (
        <button
          type="button"
          onClick={() => setTurn((turn + 1) % turns)}
          aria-label={t('interview.ideasMore')}
          title={t('interview.ideasMore')}
          className="btn btn-circle btn-ghost btn-sm -mr-1 -mb-1 shrink-0"
        >
          <ShuffleIcon className="size-4" />
        </button>
      )}
    </div>
  );
}

// Skrivetilstanden på mobil: et lag, der dækker præcis det, man kan se
// (useVisualViewport). Når tastaturet kommer op, bliver laget lavere, så
// skrivefeltet står lige over tastaturet, og spørgsmålet bliver stående øverst.
// Uden laget skubber browseren hele siden op for at vise feltet, og så
// forsvinder spørgsmålet. Spørgsmålet og ledetrådene ruller, hvis der ikke er
// plads til dem. For skærmlæsere er spørgsmålet stadig sidens overskrift.
function WriteLayer({
  question,
  prompts,
  ideas,
  children,
}: {
  question: string;
  prompts: string[];
  ideas: boolean;
  children: ReactNode;
}) {
  const view = useVisualViewport();
  // Er tastaturet oppe, står boksen lige over det, og der skal ikke være plads
  // til iPhones hjem-streg; ellers skal der.
  const keyboard = window.innerHeight - view.top - view.height > 80;
  return (
    <div className="fixed inset-x-0 z-40 flex flex-col bg-base-100" style={{ top: view.top, height: view.height }}>
      <div
        aria-hidden="true"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-4"
      >
        <p className="sv-display text-[26px] leading-tight max-sm:short:text-[22px]">{question}</p>
        {/* Idéerne står som chips, som på siden, men uden tryk: et tryk ville
            tage fokus fra feltet og lukke tastaturet. */}
        {prompts.length > 0 && ideas && (
          <ul className="mt-4 flex flex-wrap gap-1.5">
            {prompts.map((prompt) => (
              <li key={prompt} className="rounded-full bg-base-200 px-3 py-1.5 text-[15px] leading-snug">
                {prompt}
              </li>
            ))}
          </ul>
        )}
        {prompts.length > 0 && !ideas && (
          <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 text-[15px] leading-snug sv-muted marker:text-primary">
            {prompts.map((prompt) => (
              <li key={prompt}>{prompt}</li>
            ))}
          </ul>
        )}
      </div>
      {/* Boksen går 8 px ud i luften i siderne (WriteCard), så toppen og
          bunden har også 8 px. */}
      <div
        className={`flex flex-col items-center border-t border-base-300 bg-base-200 px-4 pt-2 ${
          keyboard ? 'pb-2' : 'pb-[max(0.5rem,env(safe-area-inset-bottom))]'
        }`}
      >
        {children}
      </div>
    </div>
  );
}

// Bunden af interviewet, når man skriver i stedet for at tale: på samme plads
// som indspilleren, men med appens egne flader. Krydset og Escape lukker den
// og går tilbage til mikrofonen. Spørgsmålet og ledetrådene står lige over på
// siden, så de gentages ikke i boksen. "Gem svar og fortsæt" gemmer og går
// videre, som efter et lydsvar; mikrofonen ved siden af dikterer tekst ind i
// feltet (DictateButton). Teksten ligger som kladde under
// spørgsmålet, mens man skriver (lib/text-draft.ts), så den står der igen,
// hvis man lukker boksen og kommer tilbage.
function WriteCard({
  id,
  draftKey,
  current,
  canContinue,
  onSpeak,
  onDone,
}: {
  id: string;
  draftKey: TextDraftKey;
  // Spørgsmålet, svaret hører til.
  current: Ask;
  // Emnet har svar, så "Gem svar og fortsæt" kan bruges uden ny tekst.
  canContinue: boolean;
  // Tilbage til mikrofonen. Kladden bliver liggende.
  onSpeak: () => void;
  // saved: der blev gemt ny tekst.
  onDone: (saved: boolean) => void;
}) {
  const { t } = useI18n();
  const saveText = useSaveTextAnswer(id);
  const [text, setText] = useState(() => loadTextDraft(draftKey));
  const [dictating, setDictating] = useState<DictateState>('idle');
  const field = useRef<HTMLTextAreaElement>(null);
  // Hvor markøren stod, sidst brugeren skrev eller trykkede i feltet. Har de
  // ikke rørt feltet, kommer dikteret tekst til sidst.
  const caret = useRef<[number, number] | null>(null);
  const busy = saveText.isPending || dictating !== 'idle';

  function rememberCaret() {
    if (field.current) caret.current = [field.current.selectionStart, field.current.selectionEnd];
  }

  // Dikteret tekst sættes ind ved markøren med mellemrum til ordene omkring.
  function insert(dictated: string) {
    const [start, end] = caret.current ?? [text.length, text.length];
    const before = text.slice(0, start);
    const after = text.slice(end);
    const lead = before && !/\s$/.test(before) ? ' ' : '';
    const trail = after && !/^\s/.test(after) ? ' ' : '';
    const next = before + lead + dictated + trail + after;
    const at = (before + lead + dictated).length;
    setText(next);
    saveTextDraft(draftKey, next);
    caret.current = [at, at];
    requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.setSelectionRange(at, at);
    });
  }

  // Står der tekst i feltet, gemmes den først. Ellers går man bare videre.
  function saveAnswer() {
    if (!text.trim()) return onDone(false);
    // mutateAsync og ikke mutate med onSuccess: når svaret er gemt, hentes
    // emnet igen, og står der så et nyt spørgsmål, er boksen skiftet ud (key),
    // før svaret er tilbage. Så kører mutate's onSuccess aldrig, og kladden
    // blev liggende og dukkede op igen under "Skriv" i Dine svar.
    void saveText
      .mutateAsync({
        topicKey: draftKey.topicKey,
        text,
        followUpId: current.kind === 'main' ? undefined : current.id,
        questionIndex: current.kind === 'main' ? current.main : undefined,
        reserveQuestionId: current.kind === 'main' ? current.reserveId : undefined,
      })
      .then(
        () => {
          deleteTextDraft(draftKey);
          onDone(true);
        },
        () => {
          // Fejlen vises fra saveText.isError.
        },
      );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        saveAnswer();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !busy) onSpeak();
      }}
      // På mobil går boksen 8 px ud i bundens luft i hver side og har mindre
      // luft indeni, så feltet bliver bredere. Fra sm er den lige så bred som
      // spørgsmålet og ledetrådene (max-w-3xl).
      className="flex w-full flex-col gap-4 rounded-3xl border border-base-300 bg-base-100 px-4 py-5 max-sm:w-[calc(100%+1rem)] sm:max-w-3xl sm:px-6 lg:px-8 lg:py-6"
    >
      <div className="flex items-center justify-between gap-3">
        <p id="write-label" className="text-[17px] font-bold leading-snug">
          {t('interview.answerLabel')}
        </p>
        <button
          type="button"
          onClick={onSpeak}
          disabled={busy}
          aria-label={t('interview.writeClose')}
          title={t('interview.writeClose')}
          className="btn btn-circle btn-sm -mr-1 shrink-0 border-0 bg-base-200 hover:bg-base-300"
        >
          <XIcon className="size-4" />
        </button>
      </div>
      {saveText.isError && (
        <div role="alert" className="alert alert-error text-[15px]">
          {t('interview.saveError')}
        </div>
      )}
      {/* Feltet vokser med teksten op til en grænse, hvorefter det ruller: på
          mobil 4 til 6 linjer, på en kort telefon 3 til 5 og fra sm 4 til 10.
          Rammen og luften sidder på label'en, så scrollbaren holder sig fra de
          runde hjørner, og et tryk i luften sætter markøren i feltet. */}
      {/* Uden daisyUI's textarea-klasse, hvis ramme er for kraftig: feltet har
          en anden flade end boksen og en svag kant, der bliver lidt tydeligere,
          mens man skriver i det. */}
      <label className="block w-full cursor-text rounded-xl bg-base-200/60 px-4 py-3 ring-1 ring-base-content/10 ring-inset focus-within:ring-base-content/20">
        <textarea
          ref={field}
          autoFocus
          aria-labelledby="write-label"
          aria-describedby="interview-question"
          // Låst mens svaret gemmes, så det gemte er det, der står i feltet, og
          // mens der dikteres, så teksten kommer ind, hvor markøren stod.
          readOnly={busy}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            saveTextDraft(draftKey, event.target.value);
            rememberCaret();
          }}
          onKeyUp={rememberCaret}
          onPointerUp={rememberCaret}
          placeholder={t('interview.answerPlaceholder')}
          className="block min-h-[4lh] max-h-[6lh] w-full resize-none bg-transparent text-[17px] leading-relaxed outline-none [field-sizing:content] read-only:opacity-60 max-sm:[@media(max-height:700px)]:min-h-[3lh] max-sm:[@media(max-height:700px)]:max-h-[5lh] sm:max-h-[10lh] sm:min-h-[4lh]"
        />
      </label>
      {/* Mikrofonen til diktering til venstre; på mobil fylder "Gem" resten af
          rækken, fra sm står "Gem" til højre. */}
      <div className="flex flex-wrap items-center gap-3 sm:justify-between">
        <DictateButton bookId={id} onText={insert} onState={setDictating} />
        <button
          type="submit"
          disabled={(!text.trim() && !canContinue) || busy}
          className="btn btn-primary flex-1 rounded-full px-8 text-base font-bold sm:flex-none"
        >
          {saveText.isPending && <span className="loading loading-spinner loading-sm" />}
          {t('interview.save')}
        </button>
      </div>
    </form>
  );
}

// Et svar i arket "Det har du fortalt", foldet sammen til to linjer. Kun et
// svar, der er længere end de to linjer, kan foldes ud og har pilen; et kort
// svar, et svar, der skrives ud, og et, der fejlede, står bare. Længden måles
// igen, når arket skifter bredde. `children` står i stedet for teksten, mens
// der ingen er.
function FoldedAnswer({
  text,
  open,
  onToggle,
  head,
  children,
}: {
  text: string | null;
  open: boolean;
  onToggle: () => void;
  head: ReactNode;
  children: ReactNode;
}) {
  // Teksten får en ny node, når svaret skifter mellem div og knap, så den
  // holdes i state og ikke i en ref, og målingen følger med.
  const [el, setEl] = useState<HTMLSpanElement | null>(null);
  const [long, setLong] = useState(false);
  useLayoutEffect(() => {
    // Foldet ud er der intet at måle; svaret var langt, da det blev foldet ud.
    if (!el || open) return;
    const measure = () => setLong(el.scrollHeight > el.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [el, text, open]);
  const content = (
    <>
      <span className="flex items-center justify-between gap-3 text-[13px] sv-muted">
        {head}
        {long && <ChevronDownIcon className={`size-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />}
      </span>
      {text === null ? (
        children
      ) : (
        <span ref={setEl} className={`whitespace-pre-line ${open ? '' : 'line-clamp-2'}`}>
          {text}
        </span>
      )}
    </>
  );
  const layout = '-mx-2 flex w-[calc(100%+1rem)] flex-col gap-1 rounded-lg px-2 pt-1.5 pb-3 text-left';
  if (!long) return <div className={layout}>{content}</div>;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className={`${layout} transition-colors hover:bg-base-200 focus-visible:outline-2 focus-visible:outline-primary`}
    >
      {content}
    </button>
  );
}

// Kopier og slet ved et svar: usynlige, til musen er over svaret eller
// knappen har fokus.
const HOVER_ACTION =
  'btn btn-ghost btn-xs btn-circle opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100';

// Bogens emner i et ark fra bunden ("Skift emne"), som på "Din historie":
// mærket og stregerne viser, hvor langt man er med hvert emne, og det, man er
// på, er markeret. Et tryk går til emnet; emnet, man forlader, bliver i bogen.
// Faste ledetråde til spørgsmål uden egne. Generelle nok til at passe til
// ethvert spørgsmål af den slags.
const STUCK_PROMPTS = {
  deeper: ['interview.stuck.deeper.1', 'interview.stuck.deeper.2', 'interview.stuck.deeper.3'],
  new_angle: ['interview.stuck.newAngle.1', 'interview.stuck.newAngle.2', 'interview.stuck.newAngle.3'],
  reserve: ['interview.stuck.reserve.1', 'interview.stuck.reserve.2', 'interview.stuck.reserve.3'],
} as const;

function TopicSheet({
  topics,
  answerTopics,
  current,
  onChoose,
  onClose,
}: {
  topics: BookStory['topics'];
  answerTopics: BookAnswers['topics'];
  current: number;
  onChoose: (index: number) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  const currentRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    // Med mange emner kan det, man er på, ligge under kanten.
    currentRef.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  return (
    <dialog ref={ref} className="modal modal-bottom" aria-labelledby="topics-title" onClose={onClose}>
      <motion.div {...drag.sheet} className="modal-box mx-auto flex max-h-[85dvh] w-full max-w-xl flex-col bg-base-100 p-0 pb-[env(safe-area-inset-bottom)]">
        <div {...drag.handle} className="flex justify-center pb-1 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <div className="flex items-start gap-3 px-6 pt-6 pb-2 lg:px-8">
          <div className="min-w-0 flex-1">
            <h2 id="topics-title" className="text-[22px] font-bold leading-tight">
              {t('interview.changeTopic')}
            </h2>
            <p className="mt-1 text-[15px] leading-relaxed sv-muted">
              {t('interview.changeTopicLead', {
                done: topics.filter((topic) => topic.status === 'done').length,
                total: topics.length,
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label={t('interview.toldClose')}
            className="btn btn-circle btn-ghost -mr-2"
          >
            <XIcon className="size-5" />
          </button>
        </div>
        <ul className="mt-3 mb-6 flex min-h-0 flex-col gap-2 overflow-y-auto px-6 py-1 lg:px-8">
          {topics.map((topic, i) => {
            const told = answerTopics.find((a) => a.key === topic.key)?.answers ?? [];
            const answered = answeredQuestions(told, mainCount(topic));
            const here = i === current;
            return (
              <li key={topic.key} ref={here ? currentRef : undefined}>
                {/* Hvert emne er sit eget kort, så de ikke flyder sammen. Det,
                    man er på, har en ramme og baggrund i bogens farve. */}
                <button
                  type="button"
                  aria-current={here ? 'step' : undefined}
                  onClick={() => {
                    ref.current?.close();
                    if (!here) onChoose(i);
                  }}
                  className={`flex min-h-14 w-full items-center gap-3 rounded-box border-2 px-4 py-3 text-left transition-colors ${here ? 'border-selected bg-primary/10' : 'border-transparent bg-base-200 hover:bg-base-300/70'}`}
                >
                  {/* Fluebenet kommer først, når emnets tre spørgsmål er
                      besvaret, som på "Din historie". Det emne, man er på,
                      får en prik i ringen. */}
                  <TopicMark
                    status={
                      topic.status === 'done'
                        ? answered < TOPIC_QUESTIONS
                          ? 'started'
                          : 'done'
                        : here
                          ? 'next'
                          : 'todo'
                    }
                  />
                  <span className={here ? 'flex-1 text-base font-bold' : 'flex-1 text-base'}>
                    {topic.title}
                  </span>
                  {topic.status === 'done' && <TopicBar n={i + 1} answered={answered} />}
                  {!here && <ChevronRightIcon className="size-4 shrink-0 sv-muted" />}
                </button>
              </li>
            );
          })}
        </ul>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('interview.toldClose')}</button>
      </form>
    </dialog>
  );
}

// "Passer ikke?" (M9): hvorfor spørgsmålet ikke passer. Grunden gemmes til
// admin, og spørgsmålet forsvinder fra emnet. Kun "Andet" har et tekstfelt.
const REPORT_REASONS: FollowUpReportReason[] = ['not_true', 'cant_remember', 'too_personal', 'other'];

function ReportSheet({
  question,
  onSend,
  onClose,
}: {
  question: string;
  onSend: (reason: FollowUpReportReason, note: string | undefined) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  const [reason, setReason] = useState<FollowUpReportReason | null>(null);
  const [note, setNote] = useState('');
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog ref={ref} className="modal modal-bottom" aria-labelledby="report-title" onClose={onClose}>
      <motion.div {...drag.sheet} className="modal-box mx-auto flex max-h-[85dvh] w-full max-w-xl flex-col bg-base-100 p-0 pb-[env(safe-area-inset-bottom)]">
        <div {...drag.handle} className="flex justify-center pb-1 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <form
          className="flex min-h-0 flex-col gap-4 overflow-y-auto px-6 pt-6 pb-6 lg:px-8"
          onSubmit={(event) => {
            event.preventDefault();
            if (!reason) return;
            onSend(reason, reason === 'other' && note.trim() ? note.trim() : undefined);
            ref.current?.close();
          }}
        >
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 id="report-title" className="text-[22px] font-bold leading-tight">
                {t('interview.report.title')}
              </h2>
              <p className="mt-1 text-[15px] leading-relaxed sv-muted">“{question}”</p>
            </div>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label={t('interview.toldClose')}
              className="btn btn-circle btn-ghost -mr-2"
            >
              <XIcon className="size-5" />
            </button>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="sr-only">{t('interview.report.title')}</legend>
            {REPORT_REASONS.map((option) => (
              <label
                key={option}
                className="flex cursor-pointer items-center gap-3 rounded-2xl border border-base-300 px-4 py-3 text-[17px] has-checked:border-selected has-checked:bg-base-200"
              >
                <input
                  type="radio"
                  name="reason"
                  className="radio radio-primary radio-sm"
                  checked={reason === option}
                  onChange={() => setReason(option)}
                />
                {t(`interview.report.reason.${option}`)}
              </label>
            ))}
          </fieldset>
          {reason === 'other' && (
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder={t('interview.report.notePlaceholder')}
              className="textarea w-full rounded-xl text-[17px]"
            />
          )}
          <p className="text-sm sv-muted">{t('interview.report.lead')}</p>
          <button
            type="submit"
            disabled={!reason}
            className="btn btn-primary rounded-full px-8 text-base font-medium sm:self-end"
          >
            {t('interview.report.send')}
          </button>
        </form>
      </motion.div>
    </dialog>
  );
}

// Illustrationen til den måde, der skiftes til (public/interview). Den brede
// måde har ingen endnu, og så står arket uden billede.
const SHAPE_IMAGES: Partial<Record<TopicShape, string>> = {
  open: '/interview/freespeak.png',
};

// Bekræfter skiftet af bogens måde at fortælle på og siger, hvad det gælder:
// kun de emner, man ikke er begyndt på. Øverst står illustrationen som et
// billedkort, der ånder roligt (sv-breathe), og knappen siger, hvad man
// skifter til.
function ShapeSheet({
  to,
  startedTopic,
  pending,
  failed,
  onConfirm,
  onClose,
}: {
  to: TopicShape;
  // Titlen på det emne, man står i, når det har svar; ellers null.
  startedTopic: string | null;
  pending: boolean;
  failed: boolean;
  // done lukker arket, når skiftet er gemt.
  onConfirm: (done: () => void) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const image = SHAPE_IMAGES[to];
  const close = (
    <button
      type="button"
      onClick={() => ref.current?.close()}
      aria-label={t('interview.toldClose')}
      className="btn btn-circle btn-sm border-0 bg-base-100 hover:bg-base-200"
    >
      <XIcon className="size-5" />
    </button>
  );

  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" aria-labelledby="shape-title" onClose={onClose}>
      <motion.div
        {...drag.sheet}
        className="modal-box flex max-h-[92dvh] flex-col gap-0 overflow-y-auto bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-lg sm:p-8"
      >
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-4 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        {/* Billedet fylder kortet helt ud (object-cover), så dets egen
            baggrund ikke står som en firkant på arket, heller ikke i mørk. */}
        {image && (
          <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-3xl">
            <img src={image} alt="" className="sv-breathe size-full object-cover" />
            <div className="absolute right-3 top-3">{close}</div>
          </div>
        )}
        <div className={`sv-step-in flex flex-col ${image ? 'mt-6' : ''}`}>
          <div className="flex items-start gap-3">
            <h2 id="shape-title" className="sv-display min-w-0 flex-1 text-[26px] leading-tight sm:text-[28px]">
              {t(`interview.shape.${to}.title`)}
            </h2>
            {!image && <div className="-mr-2 -mt-1">{close}</div>}
          </div>
          <p className="mt-3 text-[17px] leading-relaxed">{t(`interview.shape.${to}.text`)}</p>
          <p className="mt-4 rounded-2xl bg-base-200 px-4 py-3 text-[15px] leading-relaxed sv-muted">
            {startedTopic
              ? t('interview.shape.scopeStarted', { topic: startedTopic })
              : t('interview.shape.scope')}
          </p>
          {failed && (
            <div role="alert" className="alert alert-error alert-soft mt-4 text-[15px]">
              {t('flow.error')}
            </div>
          )}
        </div>
        <div className="modal-action mt-6 flex-col-reverse gap-2 sm:flex-row sm:items-center">
          <button type="button" onClick={() => ref.current?.close()} className="btn btn-ghost btn-lg">
            {t('interview.shape.cancel')}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => onConfirm(() => ref.current?.close())}
            className="btn btn-primary btn-lg text-lg font-medium sm:ml-auto"
          >
            {pending && <span className="loading loading-spinner loading-sm" />}
            {t(`interview.shape.${to}.button`)}
          </button>
        </div>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('interview.toldClose')}</button>
      </form>
    </dialog>
  );
}

// Så længe ventes der på emnets næste spørgsmål, før man får valget mellem at
// fortælle mere om emnet og gå videre. Et lydsvar skal først skrives ned, og så
// stiller AI'en spørgsmålene; det tager typisk under et halvt minut.
const WAIT_MS = 90_000;

// Mens lyden gemmes: en bjælke, der bevæger sig, så man kan se, at der sker
// noget. Tager det mere end 15 sekunder (langsomt net eller en lang optagelse),
// står der det, så det ikke ligner, at siden er gået i stå.
const SLOW_SAVE_MS = 15_000;

function SavingAnswer() {
  const { t } = useI18n();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), SLOW_SAVE_MS);
    return () => clearTimeout(id);
  }, []);
  return (
    <div role="status" className="flex w-full max-w-xs flex-col items-center gap-3 text-center">
      <p className="text-[17px] font-medium">{t('interview.savingAnswer')}</p>
      <progress className="progress progress-accent h-1.5 w-full" aria-hidden />
      {slow && <p className="text-[15px] leading-normal sv-muted">{t('interview.savingSlow')}</p>}
    </div>
  );
}
