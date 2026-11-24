import type { Logger } from '@nestjs/common';
import { SEND_DUE_GIFTS } from '@storvify/shared';
import type { Queue } from 'bullmq';

/**
 * Beder workeren sende de gaver, hvis tidspunkt er nået, nu i stedet for ved
 * næste runde (højst 5 minutter). Kaldes, når en gave er gemt som betalt,
 * udstedt, gensendt eller flyttet. Svaret venter ikke på køen; fejler den,
 * sendes gaven ved næste runde.
 */
export function sendDueGiftsNow(queue: Queue, logger: Logger): void {
  queue.add(SEND_DUE_GIFTS, {}).catch((error: unknown) => logger.error('Gaver kom ikke i kø til afsendelse', error));
}
