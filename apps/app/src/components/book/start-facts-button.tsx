import { useStartFacts } from '@storvify/api-client';
import { useNavigate } from 'react-router';
import { useI18n } from '../../i18n/i18n';
import { FormError } from '../ui/form-error';

// Når der er fortalt nok, starter knappen bogens story bible
// (docs/BOOK_PIPELINE.md, fase 2) og går til siden, hvor fakta tjekkes.
export function StartFactsButton({ id }: { id: string }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const start = useStartFacts(id);
  return (
    <>
      {start.isError && <FormError>{t('facts.startError')}</FormError>}
      <button
        type="button"
        onClick={() => start.mutate(undefined, { onSuccess: () => navigate(`/books/${id}/facts`) })}
        disabled={start.isPending}
        className="btn btn-primary btn-lg w-full text-lg font-medium"
      >
        {start.isPending && <span className="loading loading-spinner loading-sm" />}
        {t('facts.start')}
      </button>
    </>
  );
}
