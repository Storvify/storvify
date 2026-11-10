import { useSupportUnread } from '@storvify/api-client';
import type { SupportUnread } from '@storvify/shared';
import type { ComponentType, SVGProps } from 'react';
import { NavLink } from 'react-router';
import { useI18n } from '../i18n/i18n';
import { FeedbackIcon, InboxIcon, OverviewIcon, QuestionsIcon } from './icons';

type NavItem = {
  to: string;
  label: 'nav.overview' | 'nav.questions' | 'nav.feedback' | 'nav.contact';
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  end?: boolean;
  // Hvilken ulæst-tæller der vises ved punktet.
  unread?: keyof SupportUnread;
};

// Nye sider i admin tilføjes her og i router.tsx.
const navItems: NavItem[] = [
  { to: '/', label: 'nav.overview', icon: OverviewIcon, end: true },
  { to: '/questions', label: 'nav.questions', icon: QuestionsIcon },
  { to: '/contact-requests', label: 'nav.contact', icon: InboxIcon, unread: 'contact' },
  { to: '/feedback', label: 'nav.feedback', icon: FeedbackIcon, unread: 'feedback' },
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
                className="group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 aria-[current=page]:bg-stone-100 aria-[current=page]:font-medium aria-[current=page]:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800/60 dark:hover:text-stone-100 dark:aria-[current=page]:bg-stone-800/60 dark:aria-[current=page]:text-stone-100"
              >
                <span
                  aria-hidden
                  className="absolute -left-3 h-4 w-1 rounded-r-full bg-stone-900 opacity-0 group-aria-[current=page]:opacity-100 dark:bg-stone-100"
                />
                <Icon className="size-[18px] shrink-0" />
                <span className="truncate">{t(label)}</span>
                {count > 0 && (
                  <span className="ml-auto rounded-full bg-blue-500 px-2 py-0.5 text-xs font-semibold tabular-nums text-white">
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
      <p className="px-6 py-4 text-[11px] text-stone-400 dark:text-stone-500">
        © {new Date().getFullYear()} Storvify · Admin
      </p>
    </div>
  );
}
