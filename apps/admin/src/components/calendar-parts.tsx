import type { AdminPost, PostProfile } from '@storvify/shared';
import type { MouseEvent } from 'react';
import { useI18n } from '../i18n/i18n';
import { FacebookIcon, ImageIcon, InstagramIcon, VideoIcon } from './icons';
import { inSlot } from './post-editor';

// Fælles stykker til kalenderens visninger: måned (social-calendar) og uge/dag
// (time-grid).

// Uge- og dagsvisningen: højden på en time og på et opslag. Opslag har ingen
// varighed, så kortet har fast højde og lægges ved siden af hinanden, hvis de
// overlapper.
export const HOUR_HEIGHT = 64;
export const CARD_HEIGHT = 56;
// Et opslag, der trækkes i tidsgitteret, lander på hele kvarterer.
export const SNAP_MINUTES = 15;
export const statusStyle: Record<AdminPost['status'], { bar: string; dot: string; card: string }> =
  {
    draft: { bar: 'border-base-content/35', dot: 'bg-base-content/40', card: 'bg-base-100' },
    approved: { bar: 'border-info', dot: 'bg-info', card: 'bg-base-100' },
    published: { bar: 'border-success', dot: 'bg-success', card: 'bg-base-100' },
    failed: { bar: 'border-error', dot: 'bg-error', card: 'bg-error/10' },
    rejected: {
      bar: 'border-line',
      dot: 'bg-base-300',
      card: 'bg-base-100 opacity-55 line-through',
    },
  };

// Kun kladder og godkendte kan flyttes; de andre sætter workeren.
export const movable = (post: AdminPost) => post.status === 'draft' || post.status === 'approved';

export function addDays(date: Date, by: number): Date {
  const next = new Date(date);
  next.setDate(date.getDate() + by);
  return next;
}

export function minutesOf(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

/** Opslagets tid som "hh:mm", uanset sprog (Intl giver "07.00" på dansk). */
export function offSlot(post: AdminPost): boolean {
  const date = new Date(post.scheduledAt);
  const pad = (n: number) => String(n).padStart(2, '0');
  return !inSlot(`${pad(date.getHours())}:${pad(date.getMinutes())}`);
}

export function toMinutes(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/** Dagen kl. hh:mm lokal tid. */
export function at(day: string, minutes: number): Date {
  const date = new Date(`${day}T00:00:00`);
  date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return date;
}

export type Shared = {
  byDay: Map<string, AdminPost[]>;
  // Profilerne pr. kort (DA, EN eller begge).
  profiles: Map<string, PostProfile[]>;
  // Opslagene er hentet (første gang).
  loaded: boolean;
  today: string;
  now: Date;
  onOpen: (post: AdminPost) => void;
  // Et nyt opslag den dag, evt. på det klokkeslæt ("hh:mm"), man klikkede på.
  onNew: (day: string, time?: string) => void;
  onMove: (post: AdminPost, to: Date) => void;
  // Højreklik: Forsøg igen og Slet (usePostMenu).
  onMenu: (post: AdminPost) => (event: MouseEvent<HTMLElement>) => void;
};

export function PlatformIcons({
  post,
  profiles,
}: {
  post: AdminPost;
  profiles: PostProfile[] | undefined;
}) {
  const { t } = useI18n();
  // I et smalt kort i ugen er der kun plads til sprogene; resten står i opslaget.
  return (
    <span className="sv-muted @max-[5.5rem]:hidden inline-flex shrink-0 items-center gap-0.5">
      {post.platforms.includes('instagram') && (
        <InstagramIcon className="size-3.5 @max-[8rem]:hidden" />
      )}
      {post.platforms.includes('facebook') && (
        <FacebookIcon className="size-3.5 @max-[8rem]:hidden" />
      )}
      {(profiles ?? [post.profile]).map((profile) => (
        <span key={profile} className="ml-0.5 text-[11px] font-semibold tracking-wide">
          {t(`social.profile.${profile}`)}
        </span>
      ))}
    </span>
  );
}

export function Thumb({ post, size }: { post: AdminPost; size: string }) {
  if (post.mediaType === 'video') {
    return (
      <span className={`${size} grid shrink-0 place-items-center rounded-lg bg-base-300`}>
        <VideoIcon className="sv-muted size-4" />
      </span>
    );
  }
  return post.mediaUrl ? (
    <img
      src={post.mediaUrl}
      alt=""
      loading="lazy"
      draggable={false}
      className={`${size} shrink-0 rounded-lg bg-base-300 object-cover`}
    />
  ) : (
    <span className={`${size} grid shrink-0 place-items-center rounded-lg bg-base-300`}>
      <ImageIcon className="sv-muted size-4" />
    </span>
  );
}

export function usePostLabel() {
  const { t, locale } = useI18n();
  const timeFormat = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' });
  return {
    time: (post: AdminPost) => timeFormat.format(new Date(post.scheduledAt)),
    label: (post: AdminPost) =>
      [
        timeFormat.format(new Date(post.scheduledAt)),
        t(`social.status.${post.status}`),
        post.platforms.map((p) => t(`social.platform.${p}`)).join(', '),
        post.caption.slice(0, 80),
      ].join(', '),
  };
}
