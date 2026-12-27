// Interviewets optagelse i appen (#36): mikrofon, optagelse, kladder på enheden og upload.
// Skærmene bygges oven på; her er kun logikken.
export { latestDraftTopic, loadDraft, type DraftKey, type PartInput } from './drafts';
export { audioBody, useAnswerParts } from './use-answer-parts';
export { useMicPermission, type MicPermission } from './use-mic-permission';
export {
  LEVEL_MS,
  levelTransition,
  RECORDING_MIME_TYPE,
  useRecorder,
  type Recording,
} from './use-recorder';
