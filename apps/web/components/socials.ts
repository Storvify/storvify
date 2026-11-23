import { SOCIALS, type SocialId } from '@storvify/shared';
import type { IconType } from 'react-icons';
import { BlueskyIcon, InstagramIcon, LinkedInIcon, ThreadsIcon, XIcon } from '@/components/icons';

// Storvify på sociale medier, til footeren og mobilmenuen. Navne og links står
// i @storvify/shared, så mails linker de samme steder hen.
const icons: Record<SocialId, IconType> = {
  instagram: InstagramIcon,
  bluesky: BlueskyIcon,
  x: XIcon,
  threads: ThreadsIcon,
  linkedin: LinkedInIcon,
};

export const socials = SOCIALS.map((social) => ({ ...social, Icon: icons[social.id] }));
