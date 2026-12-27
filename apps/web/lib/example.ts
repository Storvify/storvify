import { LANDING_BUCKET, LandingExampleSchema, type LandingExample } from '@storvify/shared';
import { unstable_cache } from 'next/cache';
import { ENV } from 'varlock/env';

const bucketUrl = `${ENV.SUPABASE_URL}/storage/v1/object/public/${LANDING_BUCKET}`;

/**
 * Lydeksemplet, eller null, når der ikke ligger et. Så er siden og alle links
 * til den skjult. Hentes igen hvert 5. minut, så et eksempel, der bliver
 * slettet i Storage, forsvinder uden et deploy. unstable_cache og ikke fetch's
 * egen cache: den gemmer kun svar med 200, så et slettet eksempel blev stående.
 */
export const landingExample = unstable_cache(
  async (): Promise<(LandingExample & { audioUrl: string }) | null> => {
    try {
      const response = await fetch(`${bucketUrl}/example.json`, { cache: 'no-store' });
      if (!response.ok) return null;
      const example = LandingExampleSchema.parse(await response.json());
      return { ...example, audioUrl: `${bucketUrl}/${example.audio}` };
    } catch (err) {
      console.error('Could not load the audio example', err);
      return null;
    }
  },
  ['landing-example'],
  { revalidate: 300 },
);
