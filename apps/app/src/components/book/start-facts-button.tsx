import { useStartFacts } from '@storvify/api-client';
import { useNavigate } from 'react-router';
import { useI18n, type Key } from '../../i18n/i18n';
import { FormError } from '../ui/form-error';

// Når der er fortalt nok, starter knappen bogens story bible
// (docs/BOOK_PIPELINE.md, fase 2) og går til siden, hvor fakta tjekkes.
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
        onClick={() => start.mutate(undefined, { onSuccess: () => navigate(`/books/${id}/facts`) })}
        disabled={disabled || start.isPending}
        className={className}
      >
        {start.isPending && <span className="loading loading-spinner loading-sm" />}
        {t(label)}
      </button>
    </>
  );
}
