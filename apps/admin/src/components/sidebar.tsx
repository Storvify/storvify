import { useAdminRefunds, useSupportUnread } from '@storvify/api-client';
import type { SupportUnread } from '@storvify/shared';
import type { ComponentType, SVGProps } from 'react';
import { NavLink } from 'react-router';
import { useI18n } from '../i18n/i18n';
import { Spaced } from './spaced';
import {
  AnalyticsIcon,
  CostsIcon,
  CustomersIcon,
  FeedbackIcon,
  FlagIcon,
  HistoryIcon,
  InboxIcon,
  MegaphoneIcon,
  OverviewIcon,
  QuestionsIcon,
  RefundIcon,
  ResultsIcon,
  ShieldIcon,
} from './icons';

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
    | 'nav.refunds'
    | 'nav.log'
    | 'nav.social'
    | 'nav.results'
    | 'nav.consents';
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  end?: boolean;
  // Hvilken ulæst-tæller der vises ved punktet.
  unread?: keyof SupportUnread;
  // Anmodninger om refusion, der venter på en superadmin.
  waiting?: true;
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
      { to: '/', label: 'nav.overview', icon: OverviewIcon, end: true },
      { to: '/analytics', label: 'nav.analytics', icon: AnalyticsIcon },
      { to: '/costs', label: 'nav.costs', icon: CostsIcon },
    ],
  },
  {
    label: 'nav.group.customers',
    items: [
      { to: '/contact-requests', label: 'nav.contact', icon: InboxIcon, unread: 'contact' },
      // Gavekort er en fane under Brugere (/users/gift-cards).
      { to: '/users', label: 'nav.customers', icon: CustomersIcon },
      { to: '/refunds', label: 'nav.refunds', icon: RefundIcon, waiting: true },
    ],
  },
  {
    label: 'nav.group.book',
    items: [
      { to: '/questions', label: 'nav.questions', icon: QuestionsIcon },
      { to: '/follow-ups', label: 'nav.followUps', icon: FlagIcon },
    ],
  },
  {
    label: 'nav.group.marketing',
    // Opslag har fanerne til at lave opslag; resultater og samtykker er egne sider.
    items: [
      { to: '/social', label: 'nav.social', icon: MegaphoneIcon },
      { to: '/marketing/results', label: 'nav.results', icon: ResultsIcon },
      { to: '/marketing/consents', label: 'nav.consents', icon: ShieldIcon },
    ],
  },
  {
    label: 'nav.group.product',
    bottom: true,
    items: [
      { to: '/feedback', label: 'nav.feedback', icon: FeedbackIcon, unread: 'feedback' },
      { to: '/log', label: 'nav.log', icon: HistoryIcon },
    ],
  },
];

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const unread = useSupportUnread().data;
  const waitingRefunds = useAdminRefunds({ status: 'requested' }).data?.waiting ?? 0;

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
                const count = waiting ? waitingRefunds : counter && unread ? unread[counter] : 0;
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
                      {count > 0 && (
                        <span className="ml-auto inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-secondary px-2 text-[13px] font-bold tabular-nums text-secondary-content">
                          <span aria-hidden>{count > 99 ? '99+' : count}</span>
                          <span className="sr-only">{t(waiting ? 'nav.waiting' : 'nav.unread', { count })}</span>
                        </span>
                      )}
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
