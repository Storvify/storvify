import { Link, useRouteError } from 'react-router';
import { AlertIcon } from '../components/icons';
import { useI18n } from '../i18n/i18n';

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
        className="flex w-full max-w-md flex-col items-center gap-5 text-center"
      >
        <AlertIcon className="size-10 text-error" />
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold">{t('error.title')}</h1>
          <p className="opacity-75">{t('error.text')}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn btn-primary"
          >
            {t('error.retry')}
          </button>
          <Link to="/" reloadDocument className="btn btn-outline">
            {t('error.home')}
          </Link>
        </div>
        <details className="w-full rounded-box bg-base-200 p-4 text-left text-sm">
          <summary className="cursor-pointer font-medium">{t('error.details')}</summary>
          <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words">{detail}</pre>
        </details>
      </section>
    </div>
  );
}
