import { Logger } from '@nestjs/common';
import { posthogQuery as query, type PostHogApi } from '@storvify/shared';
import { ENV } from 'varlock/env';

const logger = new Logger('PostHog');

const posthogApi = (): PostHogApi => ({ host: ENV.POSTHOG_HOST, key: ENV.POSTHOG_PERSONAL_API_KEY });

/** Landingens to domæner, ikke appen, som også sender sidevisninger. */
export const landingHosts = (): string[] => [ENV.WEB_URL_DA, ENV.WEB_URL_EN].map((url) => new URL(url).host);

/** Kører `work` mod PostHog. Null, hvis PostHog ikke svarede; fejlen logges uden indhold. */
export async function fromPostHog<T>(work: (api: PostHogApi) => Promise<T>): Promise<T | null> {
  try {
    return await work(posthogApi());
  } catch (error) {
    logger.error(`PostHog fejlede: ${(error as Error).message}`);
    return null;
  }
}

/** En HogQL-forespørgsel; null, hvis PostHog ikke svarede. */
export function posthogQuery<Row extends unknown[]>(hogql: string): Promise<Row[] | null> {
  return fromPostHog((api) => query<Row>(api, hogql));
}
