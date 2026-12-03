import { useI18n } from '../../i18n/i18n';

// Spring til indhold (WCAG 2.4.1): det første, Tab rammer på siden. Usynligt,
// til det får fokus. Flytter fokus til sidens <main>, så næste Tab er i
// indholdet og ikke i menuen.
export function SkipLink() {
  const { t } = useI18n();
  return (
    <a
      href="#main"
      onClick={(event) => {
        const main = document.querySelector('main');
        if (!main) return;
        event.preventDefault();
        main.tabIndex = -1;
        main.focus();
      }}
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-5 focus:py-3 focus:font-bold focus:text-primary-content"
    >
      {t('nav.skip')}
    </a>
  );
}
