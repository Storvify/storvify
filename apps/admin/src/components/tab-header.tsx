import { motion } from 'motion/react';
import { Link, useLocation } from 'react-router';
import { spring } from '../lib/motion';
import { CountBadge } from './count-badge';

/** Pillen bag det valgte. Med samme id glider den fra det forrige valg til det nye. */
export function Pill({ id, value }: { id: string; value: string }) {
  return (
    <motion.span
      layoutId={id}
      layoutDependency={value}
      transition={spring.snappy}
      className="absolute inset-0 rounded-full bg-primary/15"
    />
  );
}

/**
 * Fanerne i toppen af en side. På en telefon fylder rækken bredden, og fanerne
 * deler den; fra sm er rækken så bred som fanerne.
 */
export function Tabs({
  id,
  label,
  tabs,
}: {
  id: string;
  // Navnet på fanerækken for skærmlæsere.
  label: string;
  tabs: { to: string; title: string; count?: number }[];
}) {
  const { pathname } = useLocation();
  return (
    <nav aria-label={label} className="w-full min-w-0 sm:w-auto">
      <div className="flex w-full overflow-x-auto rounded-full bg-base-200 p-1 [scrollbar-width:none] sm:inline-flex sm:w-auto">
        {tabs.map(({ to, title, count = 0 }) => (
          <Link
            key={to}
            to={to}
            aria-current={pathname === to ? 'page' : undefined}
            className="relative inline-flex h-10 flex-auto items-center justify-center whitespace-nowrap rounded-full px-3 text-[14px] text-(--muted) transition-colors hover:text-base-content focus-visible:-outline-offset-2 aria-[current=page]:font-medium aria-[current=page]:text-base-content sm:flex-none sm:px-4 sm:text-[15px]"
          >
            {pathname === to && <Pill id={id} value={to} />}
            <span className="relative flex items-center gap-2">
              {title}
              <CountBadge count={count} />
            </span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
