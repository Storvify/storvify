import { useAdminPosts, usePostComments } from '@storvify/api-client';
import type { AdminPost } from '@storvify/shared';
import { useMemo, type ReactNode } from 'react';
import { useI18n } from '../i18n/i18n';
import { localDay, mondayOf } from '../lib/dates';
import { paths } from '../lib/paths';
import { groupPosts } from './post-groups';
import { TabHeader } from './tab-header';

/**
 * Toppen af Opslag. Tallene viser, hvilken fane menuens tal ved Opslag
 * kommer fra: udkast til godkendelse og kommentarer, der venter på svar.
 */
export function SocialHeader({ action }: { action?: ReactNode }) {
  const { t } = useI18n();
  const drafts = draftsToApprove(useWeekPosts().list.data?.items ?? [], new Date()).length;
  const comments = usePostComments().data?.waiting ?? 0;
  return (
    <TabHeader
      title={t('nav.social')}
      label={t('social.tabs')}
      action={action}
      tabs={[
        { to: paths.social, title: 'social.tab.week', lead: 'social.weekLead', count: drafts },
        { to: paths.socialIdeas, title: 'social.tab.ideas', lead: 'social.ideasLead' },
        {
          to: paths.socialComments,
          title: 'social.tab.comments',
          lead: 'social.commentsLead',
          count: comments,
        },
        { to: paths.socialConsents, title: 'social.tab.consents', lead: 'social.consentsLead' },
      ]}
    />
  );
}

/** Toppen af Kalender: kalenderen over opslagene og kampagnerne, begge planlægning i tid. */
export function CalendarHeader({ action }: { action?: ReactNode }) {
  const { t } = useI18n();
  return (
    <TabHeader
      title={t('nav.calendar')}
      label={t('calendar.tabs')}
      action={action}
      tabs={[
        { to: paths.calendar, title: 'social.tab.calendar', lead: null },
        { to: paths.campaigns, title: 'social.tab.campaigns', lead: 'social.campaignsLead' },
      ]}
    />
  );
}

/**
 * Opslagene i denne og næste uge. Denne uge viser dem, og menuen tæller
 * udkastene; samme forespørgsel, så de deler svaret.
 */
export function useWeekPosts() {
  const today = localDay(new Date());
  const monday = useMemo(() => mondayOf(new Date(`${today}T12:00:00`)), [today]);
  const end = useMemo(() => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + 14);
    return date;
  }, [monday]);
  const list = useAdminPosts({ from: monday.toISOString(), to: end.toISOString() });
  return { monday, list };
}

/** Udkast, der venter på godkendelse: ét pr. opslag (begge udgaver godkendes sammen), og kun dem, der ikke er gået. */
export function draftsToApprove(items: AdminPost[], now: Date): AdminPost[] {
  return groupPosts(items).filter(
    (post) => post.status === 'draft' && new Date(post.scheduledAt) >= now,
  );
}
