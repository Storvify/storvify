import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** Længden af en lydfil i ms, målt med ffprobe. */
export async function durationMs(file: string): Promise<number> {
  const { stdout } = await run('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'default=nw=1:nk=1',
    file,
  ]);
  return Math.round(Number(stdout.trim()) * 1000);
}

/**
 * Sætter mp3-filer efter hinanden til én mp3 (genkodet, så længderne passer),
 * med `pauseMs` stilhed efter hver.
 */
export async function concatMp3(
  inputs: { file: string; pauseMs: number }[],
  output: string,
): Promise<void> {
  const padded = inputs
    .map(({ pauseMs }, i) => `[${i}:a]${pauseMs > 0 ? `apad=pad_dur=${pauseMs}ms` : 'anull'}[p${i}];`)
    .join('');
  const joined = inputs.map((_, i) => `[p${i}]`).join('');
  await run('ffmpeg', [
    '-hide_banner',
    '-loglevel', 'error',
    '-y',
    ...inputs.flatMap(({ file }) => ['-i', file]),
    '-filter_complex', `${padded}${joined}concat=n=${inputs.length}:v=0:a=1[out]`,
    '-map', '[out]',
    '-c:a', 'libmp3lame',
    '-b:a', '128k',
    output,
  ]);
}
