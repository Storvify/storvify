import type { ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router';
import { useI18n, type Key } from '../i18n/i18n';
import { CountBadge } from './count-badge';

const tabClass =
  'inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[15px] text-base-content/72 transition-colors hover:text-base-content aria-[current=page]:bg-primary/15 aria-[current=page]:font-medium aria-[current=page]:text-base-content';

interface HeaderTab {
  to: string;
  title: Key;
  lead: Key | null;
  // Det, der venter på fanen (vises som tal).
  count?: number;
}

/**
 * Toppen af en side med faner (Opslag, Kalender, Statistik): overskriften med
 * evt. en handling til højre, fanerne på deres egen linje og fanens
 * beskrivelse under dem. Fanerne har en fast plads, så de ikke flytter sig,
 * når handlingen eller beskrivelsen skifter.
 */
export function TabHeader({
  title,
  label,
  tabs,
  action,
}: {
  title: string;
  // Navnet på fanerækken for skærmlæsere.
  label: string;
  tabs: HeaderTab[];
  action?: ReactNode;
}) {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const current = tabs.find((tab) => tab.to === pathname) ?? tabs[0]!;
  return (
    <header className="space-y-4">
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-4">
        <h1 className="sv-display text-3xl sm:text-[34px]">{title}</h1>
        {action}
      </div>
      <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="inline-flex rounded-full bg-base-200 p-1">
          {tabs.map((tab) => (
            <NavLink key={tab.to} to={tab.to} end className={tabClass}>
              {t(tab.title)}
              <CountBadge count={tab.count ?? 0} />
            </NavLink>
          ))}
        </div>
      </nav>
      {current.lead && <p className="sv-muted max-w-2xl">{t(current.lead)}</p>}
    </header>
  );
}
