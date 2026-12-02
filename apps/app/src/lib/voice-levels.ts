import { checkVoiceLevels, VOICE_LEVEL_WINDOW_SECONDS, type VoiceSampleIssue } from '@storvify/shared';

/**
 * Tjekker den guidede optagelse med samme regel som workeren bruger på prøven
 * fra interviewet (checkVoiceLevels): RMS-niveauet i dBFS for hvert udsnit.
 * Kan browseren ikke afkode lyden, tjekkes der ikke, så brugeren ikke
 * spærres ude.
 */
export async function checkRecording(blob: Blob): Promise<VoiceSampleIssue | null> {
  const context = new AudioContext();
  try {
    const audio = await context.decodeAudioData(await blob.arrayBuffer());
    const data = audio.getChannelData(0);
    const size = Math.round(audio.sampleRate * VOICE_LEVEL_WINDOW_SECONDS);
    const levels: number[] = [];
    for (let start = 0; start + size <= data.length; start += size) {
      let sum = 0;
      for (let i = start; i < start + size; i++) sum += data[i]! ** 2;
      levels.push(10 * Math.log10(sum / size));
    }
    return checkVoiceLevels(levels);
  } catch {
    return null;
  } finally {
    void context.close();
  }
}
