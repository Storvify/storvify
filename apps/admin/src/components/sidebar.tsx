import { useSupportUnread } from '@storvify/api-client';
import type { SupportUnread } from '@storvify/shared';
import type { ComponentType, SVGProps } from 'react';
import { NavLink } from 'react-router';
import { useI18n } from '../i18n/i18n';
import {
  AnalyticsIcon,
  CustomersIcon,
  FeedbackIcon,
  FlagIcon,
  GiftIcon,
  HistoryIcon,
  InboxIcon,
  OverviewIcon,
  QuestionsIcon,
} from './icons';

type NavItem = {
  to: string;
  label:
    | 'nav.overview'
    | 'nav.analytics'
    | 'nav.questions'
    | 'nav.followUps'
    | 'nav.feedback'
    | 'nav.contact'
    | 'nav.customers'
    | 'nav.giftCards'
    | 'nav.log';
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  end?: boolean;
  // Hvilken ulæst-tæller der vises ved punktet.
  unread?: keyof SupportUnread;
};

// Nye sider i admin tilføjes her og i router.tsx.
const navItems: NavItem[] = [
  { to: '/', label: 'nav.overview', icon: OverviewIcon, end: true },
  { to: '/analytics', label: 'nav.analytics', icon: AnalyticsIcon },
  { to: '/questions', label: 'nav.questions', icon: QuestionsIcon },
  { to: '/follow-ups', label: 'nav.followUps', icon: FlagIcon },
  { to: '/contact-requests', label: 'nav.contact', icon: InboxIcon, unread: 'contact' },
  { to: '/feedback', label: 'nav.feedback', icon: FeedbackIcon, unread: 'feedback' },
  { to: '/customers', label: 'nav.customers', icon: CustomersIcon },
  { to: '/gift-cards', label: 'nav.giftCards', icon: GiftIcon },
  { to: '/log', label: 'nav.log', icon: HistoryIcon },
];

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const unread = useSupportUnread().data;

  return (
    <div className="flex h-full flex-col">
      <nav aria-label={t('nav.label')} className="flex-1 p-3">
        <ul className="space-y-1">
          {navItems.map(({ to, label, icon: Icon, end, unread: counter }) => {
            const count = counter && unread ? unread[counter] : 0;
            return (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                onClick={onNavigate}
                className="flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] text-base-content/72 transition-colors hover:bg-base-300/60 hover:text-base-content aria-[current=page]:bg-base-300 aria-[current=page]:font-bold aria-[current=page]:text-base-content"
              >
                <Icon className="size-[18px] shrink-0" />
                <span className="truncate">{t(label)}</span>
                {count > 0 && (
                  <span className="ml-auto inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-secondary px-2 text-[13px] font-bold tabular-nums text-secondary-content">
                    <span aria-hidden>{count > 99 ? '99+' : count}</span>
                    <span className="sr-only">{t('nav.unread', { count })}</span>
                  </span>
                )}
              </NavLink>
            </li>
            );
          })}
        </ul>
      </nav>
      <p className="sv-muted px-6 py-4 text-[13px]">
        © {new Date().getFullYear()} Storvify · Admin
      </p>
    </div>
  );
}
