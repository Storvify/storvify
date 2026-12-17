import { NavLink } from 'react-router';
import { useI18n } from '../i18n/i18n';
import { paths } from '../lib/paths';
import { tabClass, tabRowClass } from './tab-header';

const tabs = [
  { to: paths.library, title: 'library.tab.photos' },
  { to: paths.libraryLogos, title: 'library.tab.logos' },
  { to: paths.libraryElements, title: 'library.tab.elements' },
] as const;

/** Fanerne i Bibliotek: Fotos, Logoer og Elementer. */
export function LibraryTabs() {
  const { t } = useI18n();
  return (
    <nav aria-label={t('library.tabs')}>
      <div className={tabRowClass}>
        {tabs.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end className={tabClass}>
            {t(tab.title)}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
