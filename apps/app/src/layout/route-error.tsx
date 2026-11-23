import { SUPPORT_EMAIL } from '@storvify/shared';
import { useEffect, useSyncExternalStore } from 'react';
import { Link, useRouteError } from 'react-router';
import { InfoIcon, OfflineIcon, RetryIcon } from '../components/icons';
import { useI18n } from '../i18n/i18n';
import { LOGO } from '../lib/brand';

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

const isOnline = () => navigator.onLine;

// Vises, når en side kaster en fejl, i stedet for React Routers rå standardside.
// Uden net forklarer den det og genindlæser selv, når forbindelsen er tilbage.
// Ellers en rolig, generel fejl med Prøv igen, vejen til biblioteket og mail
// til os. Med `inLayout` står siden i
// appens layout, så menuen bliver; ellers står den alene med logoet.
// Under udvikling vises selve fejlen sammenfoldet nederst.
export function RouteError({ inLayout = false }: { inLayout?: boolean }) {
  const { t } = useI18n();
  const error = useRouteError();
  const online = useSyncExternalStore(subscribe, isOnline);

  // Kun overgangen fra offline til online genindlæser, så en fejl, der ikke
  // skyldes nettet, aldrig ender i en løkke.
  useEffect(() => {
    if (online) return;
    const reload = () => window.location.reload();
    window.addEventListener('online', reload, { once: true });
    return () => window.removeEventListener('online', reload);
  }, [online]);

  const Icon = online ? InfoIcon : OfflineIcon;
  const title = online ? t('error.title') : t('error.offlineTitle');
  const text = online ? t('error.text') : t('error.offlineText');

  const content = (
    <section
      role="alert"
      className="mx-auto flex w-full max-w-md flex-col items-center gap-5 text-center"
    >
      <span className="flex size-16 items-center justify-center rounded-full bg-base-200 text-primary">
        <Icon className="size-8" />
      </span>
      <div className="flex flex-col gap-2">
        <h1 className="sv-display text-34 leading-tight">{title}</h1>
        <p className="sv-muted text-17">{text}</p>
      </div>
      {online && (
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn btn-primary btn-lg text-lg font-medium"
          >
            <RetryIcon className="size-5" />
            {t('error.retry')}
          </button>
          <Link to="/" reloadDocument className="btn border-0 bg-base-200 hover:bg-base-300 btn-lg text-lg font-medium">
            {t('error.home')}
          </Link>
        </div>
      )}
      {online && (
        <a href={`mailto:${SUPPORT_EMAIL}`} className="link sv-muted text-base">
          {t('error.contact')}
        </a>
      )}
      {import.meta.env.DEV && error instanceof Error && (
        <details className="w-full rounded-box bg-base-200 p-4 text-left text-sm">
          <summary className="cursor-pointer font-medium">{t('error.details')}</summary>
          <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words">
            {error.stack ?? error.message}
          </pre>
        </details>
      )}
    </section>
  );

  if (inLayout) return <div className="flex flex-1 items-center py-10">{content}</div>;

  return (
    <div className="flex min-h-dvh flex-col px-4 py-6 sm:px-8">
      <a href="/" aria-label="Storvify">
        <img src={LOGO} alt="Storvify" className="block h-7 sm:h-9" />
      </a>
      <main className="flex flex-1 items-center py-10">{content}</main>
    </div>
  );
}
