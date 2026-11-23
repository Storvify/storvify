// Storvify på sociale medier: footeren og mobilmenuen på landingen og bunden
// af mails. Platformnavnene er egennavne og oversættes ikke.
export const SOCIALS = [
  { id: 'instagram', name: 'Instagram', href: 'https://www.instagram.com/storvify' },
  { id: 'bluesky', name: 'Bluesky', href: 'https://bsky.app/profile/storvify.bsky.social' },
  { id: 'x', name: 'X', href: 'https://x.com/storvify' },
  { id: 'threads', name: 'Threads', href: 'https://www.threads.com/@storvify' },
  { id: 'linkedin', name: 'LinkedIn', href: 'https://www.linkedin.com/company/storvify' },
] as const;

export type SocialId = (typeof SOCIALS)[number]['id'];
