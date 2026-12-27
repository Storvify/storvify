import { isPostId } from './meta-pixel';
import { POST_UTM_PARAM } from './social-posts';
// Kald til PostHogs API (EU) fra api'en og workeren med den personlige nøgle,
// der kun har query:read og person:write. Nøglen gives med, så den aldrig står
// her; web og app bundler pakken. API'et tillader få forespørgsler i timen, så
// den, der kalder, cacher svaret eller kalder sjældent.

export interface PostHogApi {
  /** Ingest-hosten fra POSTHOG_HOST, fx https://eu.i.posthog.com. */
  host: string;
  /** POSTHOG_PERSONAL_API_KEY. */
  key: string;
}

async function posthogPost<Result>(api: PostHogApi, path: string, body: object): Promise<Result> {
  // Ingest-hosten tager kun imod hændelser; API'et ligger på eu.posthog.com.
  const apiHost = api.host.replace('.i.posthog.com', '.posthog.com');
  const res = await fetch(`${apiHost}/api/projects/@current/${path}/`, {
    method: 'POST',
    headers: { authorization: `Bearer ${api.key}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`PostHog svarede ${res.status}`);
  return (await res.json()) as Result;
}

/** Rækkerne fra en HogQL-forespørgsel. Kaster, hvis PostHog ikke svarer. */
export async function posthogQuery<Row extends unknown[]>(api: PostHogApi, query: string): Promise<Row[]> {
  const { results } = await posthogPost<{ results: Row[] }>(api, 'query', { query: { kind: 'HogQLQuery', query } });
  return results;
}

/**
 * Sletter en bruger og brugerens hændelser. PostHog gør det i baggrunden.
 * Kaster, hvis det fejler; en bruger, PostHog ikke kender, er ikke en fejl.
 */
export async function deletePostHogPerson(api: PostHogApi, userId: string): Promise<void> {
  const { deletion_errors: errors = [] } = await posthogPost<{ deletion_errors?: { step: string }[] }>(
    api,
    'persons/bulk_delete',
    { distinct_ids: [userId], delete_events: true },
  );
  // PostHog svarer 202, også når sletningen fejlede. Ved log_activity er
  // personen slettet, og kun PostHogs egen log mangler.
  const failed = errors.find(({ step }) => step !== 'log_activity');
  if (failed) throw new Error(`PostHog kunne ikke slette personen (${failed.step})`);
}

/**
 * Besøgende på landingen pr. opslag de seneste `days` dage: dem, der kom ind
 * med opslagets id i utm_content (postLink). Landingen måler uden cookies, så
 * samme person tæller én gang pr. dag. Instagram har ingen links i teksten, så
 * kun Facebook-opslag får besøg. `landingHosts` er landingens to domæner.
 */
export async function postVisits(api: PostHogApi, landingHosts: string[], days: number): Promise<Map<string, number>> {
  const hosts = landingHosts.map((host) => `'${host.replace(/'/g, '')}'`).join(', ');
  const rows = await posthogQuery<[string | null, number]>(
    api,
    `select properties.${POST_UTM_PARAM}, count(distinct distinct_id)
      from events
      where event = '$pageview'
        and timestamp >= now() - interval ${Math.trunc(days)} day
        and properties.$host in (${hosts})
        and properties.utm_medium = 'social'
      group by properties.${POST_UTM_PARAM}`,
  );
  return new Map(rows.filter((row): row is [string, number] => !!row[0] && isPostId(row[0])));
}
