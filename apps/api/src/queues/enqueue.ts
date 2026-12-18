import { ServiceUnavailableException } from '@nestjs/common';

/**
 * Så længe køen ikke svarer, venter et job på at komme i kø. BullMQ venter
 * på forbindelsen til Redis, før kommandoen sendes, og giver aldrig op
 * (heller ikke med `enableOfflineQueue: false`). Et kald til api'en ville så
 * hænge, mens databasen allerede siger, at arbejdet er i gang.
 */
export const ENQUEUE_TIMEOUT_MS = 5_000;

export class QueueUnavailableException extends ServiceUnavailableException {
  constructor() {
    super('The queue could not be reached');
  }
}

/**
 * Venter på, at jobbet er lagt i kø, men højst `ENQUEUE_TIMEOUT_MS`.
 * Derefter fejler det med `QueueUnavailableException`. Kommer Redis tilbage
 * bagefter, kan jobbet stadig nå at komme i kø; BullMQ kan ikke afbryde det.
 */
export async function enqueue<T>(job: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new QueueUnavailableException()), ENQUEUE_TIMEOUT_MS);
  });
  // Fejler jobbet først efter tidsgrænsen, må det ikke blive en uhåndteret fejl.
  job.catch(() => {});
  try {
    return await Promise.race([job, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
