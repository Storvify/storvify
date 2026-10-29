import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { createDb, type Db } from '@storvify/db';
import { ENV } from 'varlock/env';

export const DB = Symbol('DB');

/** Injicer med `@Inject(DB) private readonly db: Db`. */
@Global()
@Module({
  providers: [{ provide: DB, useFactory: () => createDb(ENV.DATABASE_URL) }],
  exports: [DB],
})
export class DbModule implements OnApplicationShutdown {
  constructor(@Inject(DB) private readonly db: Db) {}

  async onApplicationShutdown() {
    await this.db.$client.end();
  }
}
