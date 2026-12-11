import { Link, useRouteError } from 'react-router';
import { WarningIcon } from '../components/icons';
import { useI18n } from '../i18n/i18n';
import { softButton } from '../components/support-parts';
import { paths } from '../lib/paths';

// Vises, når en side kaster en fejl, i stedet for React Routers rå standardside.
// Med `inLayout` står den i admins layout, så menuen bliver. Fejlen selv står
// sammenfoldet nederst, da kun vi bruger admin.
export function RouteError({ inLayout = false }: { inLayout?: boolean }) {
  const { t } = useI18n();
  const error = useRouteError();
  const detail = error instanceof Error ? (error.stack ?? error.message) : String(error);

  return (
    <div className={`flex items-center justify-center px-4 py-16 ${inLayout ? '' : 'min-h-dvh'}`}>
      <section
        role="alert"
        className="flex w-full max-w-lg flex-col items-center gap-6 text-center"
      >
        <span aria-hidden className="inline-flex size-[72px] items-center justify-center rounded-full border border-base-300 bg-base-200">
          <WarningIcon className="size-8 text-secondary" />
        </span>
        <div className="flex flex-col gap-2">
          <h1 className="sv-display text-3xl sm:text-[34px]">{t('error.title')}</h1>
          <p className="sv-muted text-lg leading-relaxed">{t('error.text')}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn btn-primary btn-lg"
          >
            {t('error.retry')}
          </button>
          <Link to={paths.overview} reloadDocument className={`${softButton} btn-lg`}>
            {t('error.home')}
          </Link>
        </div>
        <details className="w-full rounded-[20px] border border-base-300 bg-base-200 px-5 py-4 text-left text-sm">
          <summary className="cursor-pointer font-medium">{t('error.details')}</summary>
          <pre className="sv-muted mt-3 overflow-x-auto whitespace-pre-wrap break-words">{detail}</pre>
        </details>
      </section>
    </div>
  );
}
