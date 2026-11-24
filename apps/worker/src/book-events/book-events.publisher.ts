import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { BOOK_CHANGED_CHANNEL } from '@storvify/shared';
import { Redis } from 'ioredis';
import { ENV } from 'varlock/env';

/**
 * Melder "bogen er ændret" til api'en (BOOK_CHANGED_CHANNEL), når workeren
 * har ændret noget, brugeren kan se, så de åbne sider følger med med det samme.
 */
@Injectable()
export class BookEventsPublisher implements OnModuleDestroy {
  private readonly logger = new Logger(BookEventsPublisher.name);
  private readonly redis = new Redis(ENV.REDIS_URL);

  /** Fejler aldrig jobbet: siden henter det nye, næste gang den alligevel spørger. */
  async publish(bookId: string): Promise<void> {
    try {
      await this.redis.publish(BOOK_CHANGED_CHANNEL, bookId);
    } catch (error) {
      this.logger.warn(`Could not announce change to book ${bookId}`, error);
    }
  }

  async onModuleDestroy() {
    await this.redis.quit();
  }
}
