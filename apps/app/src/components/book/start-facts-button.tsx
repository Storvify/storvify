import { useStartFacts } from '@storvify/api-client';
import { useNavigate } from 'react-router';
import { useI18n, type Key } from '../../i18n/i18n';
import { FormError } from '../ui/form-error';
import { bookPath } from '../../lib/paths';

// Når der er fortalt nok, starter knappen bogens story bible
// (docs/BOOK_PIPELINE.md, fase 2) og går til overblikket, hvor ventetiden
// står, mens vi læser svarene. Bagefter tjekkes fakta på deres egen side.
// Svarsiden viser den i sit mørke bogkort, med egen tekst, og låst, til alle
// emner er fortalt.
export function StartFactsButton({
  id,
  label = 'facts.start',
  className = 'btn btn-primary btn-lg w-full text-lg font-medium',
  disabled = false,
}: {
  id: string;
  label?: Key;
  className?: string;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const start = useStartFacts(id);
  return (
    <>
      {start.isError && <FormError>{t('facts.startError')}</FormError>}
      <button
        type="button"
        // mutateAsync, ikke mutate med onSuccess: når fakta er startet, hentes
        // bogen igen og skifter trin, så knappen forsvinder, før svaret når
        // frem, og TanStack kalder ikke mutate-kaldets onSuccess efter det.
        onClick={() =>
          start
            .mutateAsync()
            .then(() => navigate(bookPath(id, 'story')))
            .catch(() => undefined)
        }
        disabled={disabled || start.isPending}
        className={className}
      >
        {start.isPending && <span className="loading loading-spinner loading-sm" />}
        {t(label)}
      </button>
    </>
  );
}
