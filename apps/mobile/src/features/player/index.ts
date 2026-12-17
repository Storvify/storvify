// Afspilleren. Skærme bruger kun det her; resten er dens egne dele.
//
// En færdig bog: usePlayerSheet().playBook(book, audio, kapitel?).
// Et enkelt klip uden ark, fx smagsprøven: start({ kind: 'clip', ... }, 0), og
// stop(), når skærmen lukkes. Tid og tekst læses med usePlayerTime.
// Optagelsen bruger enterRecordingMode og leaveRecordingMode.
export { enterRecordingMode, leaveRecordingMode, useIsRecording } from './audio-mode';
export { pause, seek, SKIP, skip, start, stop, toggle, type Source, type Track } from './engine';
export { Progress } from './controls';
export { usePlayerInset } from './player-dock';
export { PlayerProvider, usePlayerSheet } from './player-provider';
export { usePlayerTheme } from './player-theme';
export { SoundWave } from './sound-wave';
export { usePlayer, usePlayerTime } from './use-player';
export { listeningPlace } from './place';
