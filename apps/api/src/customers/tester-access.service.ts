import { Injectable, Logger } from '@nestjs/common';
import { ENV } from 'varlock/env';

/**
 * Testpersoner kommer ind på my.storvify.com gennem Cloudflare Access, mens
 * appen er låst før lanceringen. Access-politikken "Testpersoner" tillader
 * mailene på en Zero Trust-liste, og her sætter vi mailen på og tager den af
 * igen. Testpersonen logger ind med en engangskode til sin mail.
 *
 * Fejler Cloudflare, gælder gavekortet stadig: fejlen logges, og mailen kan
 * sættes på listen i hånden (docs/DEPLOYMENT.md).
 */
@Injectable()
export class TesterAccessService {
  private readonly logger = new Logger(TesterAccessService.name);

  allow(email: string): Promise<void> {
    return this.edit({ append: [{ value: email, description: 'Testgavekort fra admin' }] });
  }

  revoke(email: string): Promise<void> {
    return this.edit({ remove: [email] });
  }

  private async edit(body: { append: unknown[] } | { remove: string[] }): Promise<void> {
    const url = `https://api.cloudflare.com/client/v4/accounts/${ENV.CF_ACCOUNT_ID}/gateway/lists/${ENV.CF_TESTERS_LIST_ID}`;
    try {
      const response = await fetch(url, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${ENV.CF_API_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error(`status ${response.status}: ${await response.text()}`);
    } catch (error) {
      // Mailen står ikke i loggen; den står på gavekortet.
      this.logger.error(
        `Testlisten i Cloudflare blev ikke opdateret (${'append' in body ? 'tilføj' : 'fjern'}): ${(error as Error).message}`,
      );
    }
  }
}
