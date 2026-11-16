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

/** Sætter mp3-filer efter hinanden til én mp3 (genkodet, så længderne passer). */
export async function concatMp3(inputs: string[], output: string): Promise<void> {
  const joined = inputs.map((_, i) => `[${i}:a]`).join('');
  await run('ffmpeg', [
    '-hide_banner',
    '-loglevel', 'error',
    '-y',
    ...inputs.flatMap((input) => ['-i', input]),
    '-filter_complex', `${joined}concat=n=${inputs.length}:v=0:a=1[out]`,
    '-map', '[out]',
    '-c:a', 'libmp3lame',
    '-b:a', '128k',
    output,
  ]);
}
