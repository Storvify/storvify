import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, type AudioPlayer, type AudioStatus } from 'expo-audio';
import { Image, Platform } from 'react-native';
import { enterPlaybackMode, onRecordingStart } from './audio-mode';

// Appens ene lydkilde. Den ligger uden for React, så lyden ikke afhænger af,
// hvilken skærm der er åben. Skærmene læser den med usePlayer og usePlayerTime
// (use-player.ts). Webbens udgave er player-context.tsx og active-player.tsx.

export type Track = { url: string; durationMs: number };

/** Det, der kan afspilles: en bog med kapitler, eller ét klip (smagsprøven). */
export type Source = {
  /** Kun en bog har mini-afspiller og ark. Et klip styres af den skærm, det står på. */
  kind: 'book' | 'clip';
  /** Bogens id, eller klippets egen nøgle. */
  id: string;
  /** Bogens titel, som vises på låst skærm. */
  title: string;
  /** Det, der kan spilles, i rækkefølge. Et klip har ét. */
  chapters: { index: number; title: string }[];
  /** Henter et kapitels lyd. fresh: den signerede url virker ikke længere. */
  load: (index: number, fresh: boolean) => Promise<Track>;
  /** Kaldes jævnligt med pladsen, så den kan huskes. */
  onPlace?: (index: number, seconds: number) => void;
};

export type PlayerState = {
  source: Source | null;
  chapterIndex: number;
  /** Der spilles, eller der spilles, så snart lyden er hentet. */
  playing: boolean;
  loading: boolean;
  /** Lyden kunne ikke hentes. Et tryk på afspil prøver igen. */
  error: boolean;
  /** Kapitlets længde i sekunder. */
  duration: number;
  rate: number;
};

export const SKIP = 15;
const RATES = [1, 1.25, 1.5, 0.75];
const RATE_KEY = 'storvify.player.rate';
// Den signerede url holder en time (SIGNED_URL_SECONDS i api'en). Efter en lang
// pause hentes en ny, før den gamle udløber.
export const URL_LIFETIME_MS = 50 * 60 * 1000;
// Det næste kapitels lyd hentes før tid, så skiftet også går, når skærmen er
// slukket, og iOS kun holder appen vågen et øjeblik efter den sidste lyd.
const PREFETCH_SECONDS = 45;
const SAVE_EVERY_MS = 5000;

// Billedet på låst skærm. Android kan ikke hente appens egne billeder som en url.
const artworkUrl =
  Platform.OS === 'ios'
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      Image.resolveAssetSource(require('../../../assets/icon.png'))?.uri
    : undefined;

let audio: AudioPlayer | null = null;
let state: PlayerState = {
  source: null,
  chapterIndex: 0,
  playing: false,
  loading: false,
  error: false,
  duration: 0,
  rate: 1,
};
// Brugeren vil høre lyden. Lyden selv kan være på vej eller holde pause i et opkald.
let wanted = false;
// Tæller op ved hvert skift, så et svar, der kommer for sent, ikke bruges.
let turn = 0;
// Det, der skal ske, når kapitlets lyd er klar til at spille.
let pendingAt: number | null = null;
// Afspilning er på vej (lydsessionen skiftes), men er ikke begyndt.
let starting = false;
let seeking = 0;
let loadedAt = 0;
// Hvor i kapitlet der sidst blev hentet en ny url efter en fejl.
let retriedAt: number | null = null;
let onLockScreen = false;
let prefetched = -1;
let savedAt = 0;
// Uret: tiden ved den sidste melding fra lyden. Imellem regnes den ud, så
// teksten kan følge ordene tættere, end meldingerne kommer.
let clock = { time: 0, at: 0, running: false };

const stateListeners = new Set<() => void>();
const clockListeners = new Set<() => void>();

export function subscribeState(listener: () => void) {
  stateListeners.add(listener);
  return () => void stateListeners.delete(listener);
}

export function subscribeClock(listener: () => void) {
  clockListeners.add(listener);
  return () => void clockListeners.delete(listener);
}

export const getState = () => state;

/** Tiden i kapitlet lige nu, i sekunder. */
export function getTime(): number {
  const time = clock.running ? clock.time + ((Date.now() - clock.at) / 1000) * state.rate : clock.time;
  return state.duration ? Math.min(time, state.duration) : time;
}

function set(next: Partial<PlayerState>) {
  const changed = (Object.keys(next) as (keyof PlayerState)[]).some((key) => next[key] !== state[key]);
  if (!changed) return;
  state = { ...state, ...next };
  stateListeners.forEach((listener) => listener());
}

function setClock(time: number, running: boolean) {
  clock = { time, at: Date.now(), running };
  clockListeners.forEach((listener) => listener());
}

function savePlace(index = state.chapterIndex, seconds = getTime()) {
  savedAt = Date.now();
  state.source?.onPlace?.(index, seconds);
}

function onStatus(status: AudioStatus) {
  // Efter en fejl er der ingen lyd at melde om, før brugeren prøver igen.
  if (!audio || state.error) return;
  if (pendingAt !== null) {
    // Spørg lyden selv: en melding fra det forrige kapitel kan komme for sent.
    if (audio.isLoaded) void begin();
    else if (status.error) recover();
    return;
  }
  if (status.error) return recover();
  // Mens lyden gøres klar, er meldingerne om det, der var før.
  if (state.loading || starting) return;
  if (status.didJustFinish) return finished();

  const running = audio.playing && !status.isBuffering;
  const playing = audio.playing || status.timeControlStatus === 'waitingToPlayAtSpecifiedRate';
  if (running) {
    // Efter et opkald starter iOS lyden i normal hastighed.
    if (Math.abs(status.playbackRate - state.rate) > 0.01) audio.setPlaybackRate(state.rate);
  }
  const stopped = state.playing && !playing;
  // Pause og afspil kan også komme fra låst skærm, et opkald eller hovedtelefonerne.
  wanted = playing;
  if (!seeking) setClock(status.currentTime, running);
  else if (clock.running !== running) setClock(getTime(), running);
  set({ playing });

  if (stopped || (running && Date.now() - savedAt > SAVE_EVERY_MS)) savePlace();
  if (running) prefetchNext();
}

function neighbour(step: 1 | -1) {
  const list = state.source?.chapters ?? [];
  const at = list.findIndex((chapter) => chapter.index === state.chapterIndex);
  return at === -1 ? undefined : list[at + step];
}

function prefetchNext() {
  if (state.duration - getTime() > PREFETCH_SECONDS || prefetched === state.chapterIndex) return;
  prefetched = state.chapterIndex;
  const next = neighbour(1);
  // Lykkes det ikke, hentes den igen, når kapitlet skifter.
  if (next) void state.source?.load(next.index, false).catch(() => undefined);
}

function finished() {
  const next = neighbour(1);
  if (next) {
    void load(next.index, { at: 0, play: true });
    return;
  }
  // Hørt til ende: næste gang begynder den forfra.
  wanted = false;
  set({ playing: false });
  setClock(0, false);
  void audio?.seekTo(0);
  savePlace(state.source?.chapters[0]?.index, 0);
}

// Lyden kunne ikke spilles, typisk fordi url'en er udløbet. Der prøves én gang
// med en ny url fra samme sted, og igen, hvis den siden er nået videre.
function recover() {
  const time = getTime();
  if (retriedAt === null || time > retriedAt + 5) {
    retriedAt = time;
    void load(state.chapterIndex, { at: time, play: wanted, fresh: true });
    return;
  }
  fail(time);
}

function fail(time: number) {
  wanted = false;
  pendingAt = null;
  // Ellers kunne låst skærm starte det forrige kapitel.
  audio?.replace(null);
  setClock(time, false);
  set({ loading: false, playing: false, error: true });
}

async function load(index: number, { at, play: start, fresh = false }: { at: number; play: boolean; fresh?: boolean }) {
  const { source } = state;
  if (!source) return;
  const mine = ++turn;
  wanted = start;
  pendingAt = null;
  audio?.pause();
  set({ chapterIndex: index, loading: true, error: false, playing: start });
  setClock(at, false);

  try {
    const track = await source.load(index, fresh);
    if (mine !== turn) return;
    set({ duration: track.durationMs / 1000 });
    if (!audio) {
      audio = createAudioPlayer(null, {
        updateInterval: 250,
        // Lydsessionen holdes mellem kapitlerne, også på låst skærm.
        keepAudioSessionActive: true,
      });
      audio.addListener('playbackStatusUpdate', onStatus);
    }
    loadedAt = Date.now();
    pendingAt = at;
    audio.replace({ uri: track.url });
    if (onLockScreen) audio.updateLockScreenMetadata(metadata());
    if (audio.isLoaded) void begin();
  } catch {
    if (mine === turn) fail(at);
  }
}

async function begin() {
  const at = pendingAt;
  const mine = turn;
  pendingAt = null;
  if (!audio || at === null) return;
  // Et nyt kapitel er en ny lydfil, som begynder i normal hastighed.
  audio.setPlaybackRate(state.rate);
  if (at > 0) await audio.seekTo(at, 0, 0);
  if (mine !== turn) return;
  set({ loading: false });
  if (wanted) void play();
  else set({ playing: false });
}

function metadata() {
  const { source, chapterIndex } = state;
  const chapter = source?.chapters.find((item) => item.index === chapterIndex);
  return { title: chapter?.title ?? source?.title, artist: source?.title, albumTitle: 'Storvify', artworkUrl };
}

export async function play() {
  if (!state.source) return;
  wanted = true;
  if (state.loading) return set({ playing: true });
  if (state.error) retriedAt = null;
  if (state.error || Date.now() - loadedAt > URL_LIFETIME_MS) {
    return load(state.chapterIndex, { at: getTime(), play: true, fresh: state.error });
  }
  const mine = turn;
  set({ playing: true });
  starting = true;
  const allowed = await enterPlaybackMode().catch(() => false);
  starting = false;
  if (mine !== turn || !wanted || !audio) return;
  if (!allowed) return pause();
  if (!onLockScreen) {
    onLockScreen = true;
    audio.setActiveForLockScreen(true, metadata(), {
      showSeekBackward: true,
      showSeekForward: true,
      seekBackwardIntervalSeconds: SKIP,
      seekForwardIntervalSeconds: SKIP,
    });
  }
  audio.play();
}

export function pause() {
  const time = getTime();
  const was = state.playing;
  wanted = false;
  audio?.pause();
  if (!state.loading) setClock(time, false);
  set({ playing: false });
  if (was) savePlace(state.chapterIndex, time);
}

export function toggle() {
  if (state.playing) pause();
  else void play();
}

export function seek(seconds: number) {
  const time = Math.max(0, Math.min(seconds, state.duration || seconds));
  setClock(time, clock.running);
  savePlace(state.chapterIndex, time);
  if (pendingAt !== null) pendingAt = time;
  if (!audio || state.loading || state.error) return;
  // Meldinger undervejs har stadig den gamle tid, så uret venter på lyden.
  seeking += 1;
  void audio
    .seekTo(time, 0, 0)
    .catch(() => undefined)
    .finally(() => {
      seeking -= 1;
    });
}

export function skip(seconds: number) {
  seek(getTime() + seconds);
}

/** Skift til forrige og næste kapitel. Null, når der ikke er flere. */
export function previousChapter(): (() => void) | null {
  const chapter = neighbour(-1);
  return chapter ? () => goTo(chapter.index) : null;
}

export function nextChapter(): (() => void) | null {
  const chapter = neighbour(1);
  return chapter ? () => goTo(chapter.index) : null;
}

function goTo(index: number) {
  retriedAt = null;
  void load(index, { at: 0, play: wanted });
  savePlace(index, 0);
}

/** Starter en kilde. Er det samme kapitel allerede i gang, fortsætter det bare. */
export function start(source: Source, index: number, at = 0) {
  if (state.source?.kind === source.kind && state.source.id === source.id && state.chapterIndex === index) {
    set({ source });
    void play();
    return;
  }
  if (state.playing) pause();
  retriedAt = null;
  prefetched = -1;
  set({ source });
  void load(index, { at, play: true });
}

/** Stopper lyden og slipper lydsession og låst skærm. */
export function stop() {
  if (!state.source) return;
  pause();
  turn += 1;
  pendingAt = null;
  if (audio) {
    audio.clearLockScreenControls();
    audio.remove();
    audio.release();
    audio = null;
  }
  onLockScreen = false;
  set({ source: null, chapterIndex: 0, loading: false, error: false, duration: 0 });
  setClock(0, false);
}

export function cycleRate() {
  const rate = RATES[(RATES.indexOf(state.rate) + 1) % RATES.length]!;
  setClock(getTime(), clock.running);
  set({ rate });
  audio?.setPlaybackRate(rate);
  void AsyncStorage.setItem(RATE_KEY, String(rate)).catch(() => undefined);
}

// Hastigheden huskes på enheden.
void AsyncStorage.getItem(RATE_KEY)
  .then((saved) => {
    const rate = Number(saved);
    if (RATES.includes(rate)) set({ rate });
  })
  .catch(() => undefined);

// En optagelse tager mikrofonen: lyden holder pause, og knapperne på låst skærm
// fjernes, så den ikke kan startes midt i optagelsen. De kommer igen ved afspil.
onRecordingStart(() => {
  pause();
  if (onLockScreen) audio?.clearLockScreenControls();
  onLockScreen = false;
});
