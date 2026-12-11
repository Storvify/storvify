import type { Locale } from './locale';

// Storvify på sociale medier: footeren og mobilmenuen på landingen og bunden
// af mails. Platformnavnene er egennavne og oversættes ikke. Instagram og
// Facebook har en dansk profil (storvify.dk, danske mails) og en international
// (storvify.com, engelske mails); de andre er de samme på begge sprog.
export const SOCIALS = [
  {
    id: 'instagram',
    name: 'Instagram',
    href: { da: 'https://www.instagram.com/storvify.dk', en: 'https://www.instagram.com/storvify' },
  },
  { id: 'bluesky', name: 'Bluesky', href: 'https://bsky.app/profile/storvify.bsky.social' },
  { id: 'x', name: 'X', href: 'https://x.com/storvify' },
  { id: 'threads', name: 'Threads', href: 'https://www.threads.com/@storvify' },
  {
    id: 'facebook',
    name: 'Facebook',
    href: { da: 'https://www.facebook.com/storvify.dk', en: 'https://www.facebook.com/storvify' },
  },
] as const;

export type SocialId = (typeof SOCIALS)[number]['id'];

/** De sociale medier med linket til profilen på det sprog. */
export function socialLinks(locale: Locale): { id: SocialId; name: string; href: string }[] {
  return SOCIALS.map(({ id, name, href }) => ({
    id,
    name,
    href: typeof href === 'string' ? href : href[locale],
  }));
}
