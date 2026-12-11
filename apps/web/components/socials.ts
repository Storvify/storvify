import { socialLinks, type Locale, type SocialId } from '@storvify/shared';
import type { IconType } from 'react-icons';
import { BlueskyIcon, FacebookIcon, InstagramIcon, ThreadsIcon, XIcon } from '@/components/icons';

// Storvify på sociale medier, til footeren og mobilmenuen. Navne og links står
// i @storvify/shared, så mails linker de samme steder hen. Instagram og
// Facebook linker til den danske eller den internationale profil efter sproget.
const icons: Record<SocialId, IconType> = {
  instagram: InstagramIcon,
  bluesky: BlueskyIcon,
  x: XIcon,
  threads: ThreadsIcon,
  facebook: FacebookIcon,
};

export function socials(locale: Locale) {
  return socialLinks(locale).map((social) => ({ ...social, Icon: icons[social.id] }));
}
