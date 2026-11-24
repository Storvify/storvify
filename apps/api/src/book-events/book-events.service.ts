import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { BOOK_CHANGED_CHANNEL } from '@storvify/shared';
import { Redis } from 'ioredis';
import { filter, Subject, type Observable } from 'rxjs';
import { ENV } from 'varlock/env';

/**
 * "Bogen er ændret" mellem processerne (BOOK_CHANGED_CHANNEL). Redis pub/sub,
 * fordi api'en kan køre i flere instanser, og workeren er sin egen proces.
 * Én forbindelse lytter for hele api'en og deler beskederne ud i processen.
 * Beskeden siger kun, at noget er ændret; siden henter selv det nye.
 */
@Injectable()
export class BookEventsService implements OnModuleDestroy {
  private readonly logger = new Logger(BookEventsService.name);
  private readonly publisher = new Redis(ENV.REDIS_URL);
  // En forbindelse, der abonnerer, kan ikke andet, så den er sin egen.
  private readonly subscriber = new Redis(ENV.REDIS_URL);
  private readonly changed = new Subject<string>();

  constructor() {
    this.subscriber.on('message', (_channel: string, book: string) => this.changed.next(book));
    this.subscriber.subscribe(BOOK_CHANGED_CHANNEL).catch((error: unknown) => {
      this.logger.error(`Could not subscribe to ${BOOK_CHANGED_CHANNEL}`, error);
    });
  }

  /** Meld, at bogen er ændret. `book` er id'et eller den korte kode. */
  async publish(book: string): Promise<void> {
    await this.publisher.publish(BOOK_CHANGED_CHANNEL, book);
  }

  /** Ændringerne af én bog. Den kan være meldt med id'et eller koden. */
  changes(book: { id: string; code: string | null }): Observable<string> {
    return this.changed.pipe(filter((value) => value === book.id || value === book.code));
  }

  async onModuleDestroy() {
    this.changed.complete();
    await Promise.all([this.publisher.quit(), this.subscriber.quit()]);
  }
}
