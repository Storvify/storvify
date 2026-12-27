import { useI18n } from '../i18n/i18n';
import { paths } from '../lib/paths';
import { Tabs } from './tab-header';

/** Fanerne i Bibliotek: Fotos, Logoer og Elementer. */
export function LibraryTabs() {
  const { t } = useI18n();
  return (
    <Tabs
      id="library"
      label={t('library.tabs')}
      tabs={[
        { to: paths.library, title: t('library.tab.photos') },
        { to: paths.libraryLogos, title: t('library.tab.logos') },
        { to: paths.libraryElements, title: t('library.tab.elements') },
      ]}
    />
  );
}
