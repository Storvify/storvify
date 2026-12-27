import {
  LANDING_BUCKET,
  LandingExampleSchema,
  type LandingExample,
  type Locale,
} from '@storvify/shared';
import { unstable_cache } from 'next/cache';
import { ENV } from 'varlock/env';

const bucketUrl = `${ENV.SUPABASE_URL}/storage/v1/object/public/${LANDING_BUCKET}`;

/**
 * example.json, eller null, når der ikke ligger et. Så er siden og alle links
 * til den skjult. Hentes igen hvert 5. minut, så et eksempel, der bliver
 * slettet i Storage, forsvinder uden et deploy. unstable_cache og ikke fetch's
 * egen cache: den gemmer kun svar med 200, så et slettet eksempel blev stående.
 */
const exampleFile = unstable_cache(
  async (): Promise<LandingExample | null> => {
    try {
      const response = await fetch(`${bucketUrl}/example.json`, { cache: 'no-store' });
      if (!response.ok) return null;
      return LandingExampleSchema.parse(await response.json());
    } catch (err) {
      console.error('Could not load the audio example', err);
      return null;
    }
  },
  ['landing-example'],
  { revalidate: 300 },
);

/** Lydeksemplet på ét sprog: teksten, lyden og dens tider. */
export async function landingExample(locale: Locale) {
  const example = await exampleFile();
  if (!example) return null;
  const text = example[locale];
  return {
    ...text,
    audioUrl: `${bucketUrl}/${text.audio ?? example.audio}`,
    // En egen lydfil har sine egne tider, aldrig den fælles fils.
    times: text.audio ? text.times : example.times,
  };
}
