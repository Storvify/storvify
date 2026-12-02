import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

// Hvert svar gøres til mono 44,1 kHz (de kan være webm, m4a og ogg), og de
// sættes efter hinanden og skæres til maxSeconds.
function joinFilter(count: number, maxSeconds: number): string {
  const prepared = Array.from(
    { length: count },
    (_, i) => `[${i}:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=mono[a${i}]`,
  ).join(';');
  const joined = Array.from({ length: count }, (_, i) => `[a${i}]`).join('');
  return `${prepared};${joined}concat=n=${count}:v=0:a=1,atrim=0:${maxSeconds}`;
}

/**
 * Samler lydsvarene til én mp3 (joinFilter), og lydstyrken normaliseres, så
 * stille og høje svar lyder ens for klonen.
 */
export async function buildSample(inputs: string[], output: string, maxSeconds: number) {
  await run('ffmpeg', [
    '-hide_banner',
    '-loglevel', 'error',
    '-y',
    ...inputs.flatMap((input) => ['-i', input]),
    '-filter_complex', `${joinFilter(inputs.length, maxSeconds)},loudnorm[out]`,
    '-map', '[out]',
    '-c:a', 'libmp3lame',
    '-b:a', '128k',
    output,
  ]);
}

/**
 * RMS-niveauet (dBFS) for hvert udsnit af windowSeconds i de samlede svar, før
 * lydstyrken normaliseres, til kvalitetstjekket (checkVoiceLevels).
 */
export async function measureLevels(inputs: string[], maxSeconds: number, windowSeconds: number) {
  const samples = Math.round(44100 * windowSeconds);
  const { stdout } = await run(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel', 'error',
      ...inputs.flatMap((input) => ['-i', input]),
      '-filter_complex',
      `${joinFilter(inputs.length, maxSeconds)},asetnsamples=n=${samples}:p=0,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-[out]`,
      '-map', '[out]',
      '-f', 'null',
      '-',
    ],
    { maxBuffer: 16 * 1024 * 1024 },
  );
  // Digital stilhed skrives som -inf.
  return [...stdout.matchAll(/RMS_level=(\S+)/g)].map((match) =>
    match[1] === '-inf' ? -Infinity : Number(match[1]),
  );
}
