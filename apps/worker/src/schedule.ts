import type { Queue, RepeatOptions } from 'bullmq';

/**
 * Faste jobs kører kun i produktion (NODE_ENV sættes i Dockerfilen). Dev deler
 * database med prod, så en udviklers worker ville ellers udgive opslag, sende
 * gavekortmails og slette filer i prod ved siden af prod-workeren.
 *
 * Uden for prod fjernes planen, fordi den kan ligge i den lokale Redis fra
 * før. Idempotent: samme id opdaterer planen i stedet for at lave en ny.
 */
export async function scheduleInProduction(
  queue: Pick<Queue, 'upsertJobScheduler' | 'removeJobScheduler'>,
  id: string,
  repeat: Omit<RepeatOptions, 'key'>,
): Promise<void> {
  if (process.env.NODE_ENV === 'production') await queue.upsertJobScheduler(id, repeat);
  else await queue.removeJobScheduler(id);
}
