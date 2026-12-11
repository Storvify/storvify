import { NavLink } from 'react-router';
import { useI18n } from '../i18n/i18n';
import { paths } from '../lib/paths';

const tabClass =
  'inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[15px] text-base-content/72 transition-colors hover:text-base-content aria-[current=page]:bg-primary/15 aria-[current=page]:font-medium aria-[current=page]:text-base-content';

const tabs = [
  { to: paths.library, title: 'library.tab.photos' },
  { to: paths.libraryLogos, title: 'library.tab.logos' },
  { to: paths.libraryElements, title: 'library.tab.elements' },
] as const;

/** Fanerne i Bibliotek: Fotos, Logoer og Elementer. */
export function LibraryTabs() {
  const { t } = useI18n();
  return (
    <nav aria-label={t('library.tabs')} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="inline-flex rounded-full bg-base-200 p-1">
        {tabs.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end className={tabClass}>
            {t(tab.title)}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
