import { expect, it } from 'vitest';
import { skipUnderway } from './topic-skip';

// #115: efter "Spring emnet over" blev knapperne ved med at være grå. De
// ventede på, at hele bogen var hentet igen, også stemmen, og det kald svarer
// ikke, når api'en ikke kan nå Redis.
it('knapperne er fri, når listen er hentet igen uden emnet, selvom resten af bogen stadig hentes', () => {
  // Ændringen er på vej, og listen viser stadig emnet: låst.
  expect(skipUnderway(true, ['teenager'], ['barndom', 'teenager'])).toBe(true);
  // Listen er hentet igen uden emnet, mens resten af bogen stadig hentes: fri.
  expect(skipUnderway(true, ['teenager'], ['teenager'])).toBe(false);
});
