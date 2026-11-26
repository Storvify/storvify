import { Injectable, Logger } from '@nestjs/common';
import { ENV } from 'varlock/env';

type Rule = { email?: { email: string } };
type Policy = {
  name: string;
  decision: string;
  include: Rule[];
  exclude?: Rule[];
  require?: Rule[];
  session_duration?: string;
};

/**
 * Testpersoner kommer ind på my.storvify.com gennem Cloudflare Access, mens
 * appen er låst før lanceringen. Access-politikken "Testpersoner" tillader
 * de mails, der står direkte i den, og her sætter vi mailen ind og tager den
 * ud igen. Testpersonen logger ind med en engangskode til sin mail.
 *
 * Mailene står i politikken og ikke på en Zero Trust-liste: Cloudflare godtog
 * ikke listen ved login (ingen kode, eller afvist efter koden).
 *
 * Fejler Cloudflare, gælder gavekortet stadig: fejlen logges, og mailen kan
 * sættes i politikken i hånden (docs/DEPLOYMENT.md).
 */
@Injectable()
export class TesterAccessService {
  private readonly logger = new Logger(TesterAccessService.name);

  allow(email: string): Promise<void> {
    return this.edit('tilføj', (include) =>
      include.some((rule) => rule.email?.email === email) ? include : [...include, { email: { email } }],
    );
  }

  revoke(email: string): Promise<void> {
    // En politik må ikke være tom, så pladsholderen i Cloudflare bliver stående.
    return this.edit('fjern', (include) => include.filter((rule) => rule.email?.email !== email));
  }

  // Politikken hentes og skrives tilbage hel, for Cloudflare kan ikke tilføje én regel.
  private async edit(action: string, change: (include: Rule[]) => Rule[]): Promise<void> {
    const url = `https://api.cloudflare.com/client/v4/accounts/${ENV.CF_ACCOUNT_ID}/access/policies/${ENV.CF_TESTERS_POLICY_ID}`;
    const headers = { Authorization: `Bearer ${ENV.CF_API_TOKEN}`, 'Content-Type': 'application/json' };
    try {
      const current = await fetch(url, { headers });
      if (!current.ok) throw new Error(`status ${current.status}: ${await current.text()}`);
      const { result: policy } = (await current.json()) as { result: Policy };
      const include = change(policy.include);
      // Står mailen der allerede (eller er den væk), er der intet at skrive.
      if (include.length === policy.include.length) return;
      const response = await fetch(url, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          name: policy.name,
          decision: policy.decision,
          include,
          exclude: policy.exclude ?? [],
          require: policy.require ?? [],
          session_duration: policy.session_duration,
        }),
      });
      if (!response.ok) throw new Error(`status ${response.status}: ${await response.text()}`);
    } catch (error) {
      // Mailen står ikke i loggen; den står på gavekortet.
      this.logger.error(`Testpersoner i Cloudflare blev ikke opdateret (${action}): ${(error as Error).message}`);
    }
  }
}
