import {
  useAdminFollowUpReports,
  useAdminRefunds,
  usePostComments,
  useSupportUnread,
} from '@storvify/api-client';
import type { SupportUnread } from '@storvify/shared';
import type { ComponentType, SVGProps } from 'react';
import { NavLink } from 'react-router';
import { useI18n } from '../i18n/i18n';
import { draftsToApprove, useWeekPosts } from './social-header';
import { CountBadge } from './count-badge';
import { Spaced } from './spaced';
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
} from './icons';
import { paths } from '../lib/paths';

type NavItem = {
  to: string;
  label:
    | 'nav.overview'
    | 'nav.analytics'
    | 'nav.costs'
    | 'nav.questions'
    | 'nav.followUps'
    | 'nav.feedback'
    | 'nav.contact'
    | 'nav.customers'
    | 'nav.log'
    | 'nav.social'
    | 'nav.calendar'
    | 'nav.comments'
    | 'nav.library';
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  end?: boolean;
  // Hvilken ulæst-tæller der vises ved punktet.
  unread?: keyof SupportUnread;
  // Det, der venter på os: refusioner, en superadmin skal godkende, eller
  // udkast til opslag, der skal godkendes, og kommentarer, der venter på svar,
  // eller meldinger om AI'ens spørgsmål ("Passer ikke?"), der ikke er vurderet.
  waiting?: 'refunds' | 'social' | 'comments' | 'followUps';
};

type NavGroup = {
  // Lille overskrift over gruppen. Den første gruppe har ingen.
  label?: 'nav.group.customers' | 'nav.group.book' | 'nav.group.marketing' | 'nav.group.product';
  items: NavItem[];
  // Står i bunden af menuen, adskilt med en streg.
  bottom?: boolean;
};

// Nye sider i admin tilføjes her og i router.tsx. Det daglige arbejde står
// øverst; det, vi kigger på, når vi planlægger, står i bunden.
const navGroups: NavGroup[] = [
  {
    items: [
      { to: paths.overview, label: 'nav.overview', icon: OverviewIcon, end: true },
      { to: paths.analytics, label: 'nav.analytics', icon: AnalyticsIcon },
      { to: paths.costs, label: 'nav.costs', icon: CostsIcon },
    ],
  },
  {
    label: 'nav.group.customers',
    items: [
      { to: paths.contactRequests, label: 'nav.contact', icon: InboxIcon, unread: 'contact' },
      // Gavekort og refusioner er faner under Brugere (/users/gift-cards og
      // /users/refunds). Tallet er de refusioner, der venter på godkendelse.
      { to: paths.users, label: 'nav.customers', icon: CustomersIcon, waiting: 'refunds' },
    ],
  },
  {
    label: 'nav.group.book',
    items: [
      { to: paths.questions, label: 'nav.questions', icon: QuestionsIcon },
      // Tallet er meldingerne fra fortællerne, der venter på en vurdering.
      { to: paths.followUps, label: 'nav.followUps', icon: FlagIcon, waiting: 'followUps' },
    ],
  },
  {
    label: 'nav.group.marketing',
    // Opslag har fanerne til at lave opslag; Kalender har kalenderen og
    // kampagnerne. Resultaterne står under Statistik. Kommentarer er sit eget
    // punkt, så Opslag har få nok faner til en telefon.
    // Tallene er udkastene, der venter på godkendelse (Denne uge), og
    // kommentarerne, der venter på svar.
    items: [
      { to: paths.social, label: 'nav.social', icon: MegaphoneIcon, waiting: 'social' },
      { to: paths.comments, label: 'nav.comments', icon: CommentIcon, waiting: 'comments' },
      { to: paths.calendar, label: 'nav.calendar', icon: CalendarIcon },
      { to: paths.library, label: 'nav.library', icon: ImageIcon },
    ],
  },
  {
    label: 'nav.group.product',
    bottom: true,
    items: [
      { to: paths.feedback, label: 'nav.feedback', icon: FeedbackIcon, unread: 'feedback' },
      { to: paths.log, label: 'nav.log', icon: HistoryIcon },
    ],
  },
];

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const unread = useSupportUnread().data;
  const waitingRefunds = useAdminRefunds({ status: 'requested' }).data?.waiting ?? 0;
  const drafts = draftsToApprove(useWeekPosts().list.data?.items ?? [], new Date()).length;
  const comments = usePostComments().data?.waiting ?? 0;
  const followUps = useAdminFollowUpReports({ verdict: 'new' }).data?.total ?? 0;
  const waitingFor = { refunds: waitingRefunds, social: drafts, comments, followUps };

  return (
    <div className="flex h-full flex-col">
      <nav aria-label={t('nav.label')} className="flex flex-1 flex-col gap-5 overflow-y-auto p-3">
        {navGroups.map(({ label, items, bottom }) => (
          <div
            key={label ?? 'top'}
            className={bottom ? 'mt-auto border-t border-base-300 pt-4' : undefined}
          >
            {label && (
              <p className="sv-muted px-3 pb-1.5 text-[12px] font-bold uppercase tracking-wider">
                {t(label)}
              </p>
            )}
            <ul className="space-y-1">
              {items.map(({ to, label: itemLabel, icon: Icon, end, unread: counter, waiting }) => {
                const count = waiting
                  ? waitingFor[waiting]
                  : counter && unread
                    ? unread[counter]
                    : 0;
                return (
                  <li key={to}>
                    <NavLink
                      to={to}
                      end={end}
                      onClick={onNavigate}
                      className="flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] text-base-content/72 transition-colors hover:bg-base-300/60 hover:text-base-content aria-[current=page]:bg-base-300 aria-[current=page]:font-bold aria-[current=page]:text-base-content"
                    >
                      <Icon className="size-[18px] shrink-0" />
                      <span className="truncate">{t(itemLabel)}</span>
                      <CountBadge
                        count={count}
                        kind={waiting ? 'waiting' : 'unread'}
                        className="ml-auto"
                      />
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <p className="sv-muted px-6 py-4 text-[13px]">
        <Spaced>
          {`© ${new Date().getFullYear()} Storvify`}
          Admin
        </Spaced>
      </p>
    </div>
  );
}
