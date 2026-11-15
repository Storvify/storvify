import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

/**
 * Samler lydsvarene til én mp3: hvert svar gøres til mono 44,1 kHz (de kan
 * være webm, m4a og ogg), de sættes efter hinanden, skæres til maxSeconds,
 * og lydstyrken normaliseres, så stille og høje svar lyder ens for klonen.
 */
export async function buildSample(inputs: string[], output: string, maxSeconds: number) {
  const prepared = inputs
    .map((_, i) => `[${i}:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=mono[a${i}]`)
    .join(';');
  const joined = inputs.map((_, i) => `[a${i}]`).join('');
  const filter = `${prepared};${joined}concat=n=${inputs.length}:v=0:a=1,atrim=0:${maxSeconds},loudnorm[out]`;
  await run('ffmpeg', [
    '-hide_banner',
    '-loglevel', 'error',
    '-y',
    ...inputs.flatMap((input) => ['-i', input]),
    '-filter_complex', filter,
    '-map', '[out]',
    '-c:a', 'libmp3lame',
    '-b:a', '128k',
    output,
  ]);
}
