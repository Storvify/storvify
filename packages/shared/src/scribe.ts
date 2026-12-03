import type { Locale } from './locale';

export const SCRIBE_MODEL = 'scribe_v2';
// USD pr. time lyd (elevenlabs.io/pricing/api) plus 30 % for no_verbatim, til ai_usage.
const PRICE_PER_HOUR = 0.22 * 1.3;

/**
 * Tale til tekst med ElevenLabs Scribe (docs/BOOK_PIPELINE.md, fase 1).
 * Bruges af workeren til interviewets lydsvar og indtalte ønsker om ændringer,
 * og af api'en til diktering. Nøglen gives med, så kun api og worker har den.
 */
export async function transcribe(
  apiKey: string,
  audio: Blob,
  filename: string,
  language: Locale,
): Promise<string> {
  const form = new FormData();
  form.append('model_id', SCRIBE_MODEL);
  // Bogens sprog, så korte svar ikke gættes som fx norsk.
  form.append('language_code', language);
  form.append('tag_audio_events', 'false');
  // Fjerner fyldord ("øh", "øhm"), gentagelser og falske starter, så teksten
  // kan læses og rettes. Hvad der blev sagt, ændres ikke.
  form.append('no_verbatim', 'true');
  form.append('file', audio, filename);
  const response = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
    method: 'POST',
    headers: { 'xi-api-key': apiKey },
    body: form,
  });
  if (!response.ok) {
    throw new Error(`Scribe failed with ${response.status}: ${await response.text()}`);
  }
  const { text } = (await response.json()) as { text: string };
  return text.trim();
}

/** Prisen i USD for så meget lyd. */
export function scribeCost(durationMs: number | null): string {
  return (((durationMs ?? 0) / 3_600_000) * PRICE_PER_HOUR).toFixed(6);
}
