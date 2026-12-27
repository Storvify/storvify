import type { ComponentType, SVGProps } from 'react';
import {
  AnalyticsIcon,
  CalendarIcon,
  CommentIcon,
  CostsIcon,
  CustomersIcon,
  FeedbackIcon,
  FlagIcon,
  HistoryIcon,
  ImageIcon,
  InboxIcon,
  MegaphoneIcon,
  OverviewIcon,
  QuestionsIcon,
} from '../components/icons';
import type { Key } from '../i18n/i18n';
import { paths } from './paths';
import type { QueueCount, QueueId } from './use-queues';

export interface NavPage {
  to: string;
  label: Key;
  // Køen, hvis antal vises ved siden.
  queue?: QueueId;
}

export interface NavItem extends NavPage {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  // Fanerne under punktet. Den første er punktets egen side.
  tabs?: NavPage[];
}

export interface NavGroup {
  // Lille overskrift over gruppen. Den første gruppe har ingen.
  label?: Key;
  items: NavItem[];
  // Står i bunden af menuen.
  bottom?: boolean;
}

// Nye sider i admin tilføjes her og i router.tsx. Det daglige arbejde står
// øverst; det, vi kigger på, når vi planlægger, står i bunden.
export const navGroups: NavGroup[] = [
  {
    items: [
      { to: paths.overview, label: 'nav.overview', icon: OverviewIcon },
      {
        to: paths.analytics,
        label: 'nav.analytics',
        icon: AnalyticsIcon,
        tabs: [
          { to: paths.analytics, label: 'analytics.tab.books' },
          { to: paths.analyticsPosts, label: 'analytics.tab.posts' },
        ],
      },
      { to: paths.costs, label: 'nav.costs', icon: CostsIcon },
    ],
  },
  {
    label: 'nav.group.customers',
    items: [
      { to: paths.contactRequests, label: 'nav.contact', icon: InboxIcon, queue: 'contact' },
      {
        to: paths.users,
        label: 'nav.customers',
        icon: CustomersIcon,
        tabs: [
          { to: paths.users, label: 'users.tab.users' },
          { to: paths.orders, label: 'users.tab.orders' },
          { to: paths.giftCards, label: 'users.tab.giftCards' },
          { to: paths.refunds, label: 'users.tab.refunds', queue: 'refunds' },
        ],
      },
    ],
  },
  {
    label: 'nav.group.book',
    items: [
      { to: paths.questions, label: 'nav.questions', icon: QuestionsIcon },
      {
        to: paths.followUps,
        label: 'nav.followUps',
        icon: FlagIcon,
        tabs: [
          { to: paths.followUps, label: 'followUps.tab.questions', queue: 'questionReports' },
          { to: paths.chapterReports, label: 'followUps.tab.text', queue: 'textReports' },
        ],
      },
    ],
  },
  {
    label: 'nav.group.marketing',
    items: [
      {
        to: paths.social,
        label: 'nav.social',
        icon: MegaphoneIcon,
        tabs: [
          { to: paths.social, label: 'social.tab.week', queue: 'drafts' },
          { to: paths.socialIdeas, label: 'social.tab.ideas' },
          { to: paths.socialConsents, label: 'social.tab.consents' },
        ],
      },
      { to: paths.comments, label: 'nav.comments', icon: CommentIcon, queue: 'comments' },
      {
        to: paths.calendar,
        label: 'nav.calendar',
        icon: CalendarIcon,
        tabs: [
          { to: paths.calendar, label: 'social.tab.calendar' },
          { to: paths.campaigns, label: 'social.tab.campaigns' },
        ],
      },
      { to: paths.library, label: 'nav.library', icon: ImageIcon },
    ],
  },
  {
    label: 'nav.group.product',
    bottom: true,
    items: [
      { to: paths.feedback, label: 'nav.feedback', icon: FeedbackIcon, queue: 'feedback' },
      { to: paths.log, label: 'nav.log', icon: HistoryIcon },
    ],
  },
];

const all = navGroups
  .flatMap((group) => group.items)
  .flatMap((item) => (item.tabs ?? [item]).map((page) => ({ item, page })))
  .sort((a, b) => b.page.to.length - a.page.to.length);

/**
 * Punktet og siden, som en sti hører til: den længste, der passer, så
 * /users/gift-cards/:id er Gavekort og /users/:id er Brugere.
 */
export function currentPage(pathname: string): { item: NavItem; page: NavPage } {
  return (
    all.find(({ page }) => pathname === page.to || pathname.startsWith(`${page.to}/`)) ??
    all[all.length - 1]!
  );
}

/** Det, der venter under et punkt: dets egen kø eller summen af fanernes. */
export function waitingAt(item: NavItem, queues: Record<QueueId, QueueCount>): number {
  return (item.tabs ?? [item]).reduce((sum, { queue }) => sum + ((queue && queues[queue]) ?? 0), 0);
}
