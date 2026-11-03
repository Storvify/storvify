import type { ComponentType, SVGProps } from 'react';
import { NavLink } from 'react-router';
import { useI18n } from '../i18n/i18n';
import { OverviewIcon, QuestionsIcon } from './icons';

type NavItem = {
  to: string;
  label: 'nav.overview' | 'nav.questions';
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  end?: boolean;
};

// Nye sider i admin tilføjes her og i router.tsx.
const navItems: NavItem[] = [
  { to: '/', label: 'nav.overview', icon: OverviewIcon, end: true },
  { to: '/questions', label: 'nav.questions', icon: QuestionsIcon },
];

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();

  return (
    <div className="flex h-full flex-col">
      <nav aria-label={t('nav.label')} className="flex-1 p-3">
        <ul className="space-y-1">
          {navItems.map(({ to, label, icon: Icon, end }) => (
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
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <p className="px-6 py-4 text-[11px] text-stone-400 dark:text-stone-500">
        © {new Date().getFullYear()} Storvify · Admin
      </p>
    </div>
  );
}
