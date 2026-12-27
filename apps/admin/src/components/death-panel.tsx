import { useCloseAfterDeath, useDeathPreview } from '@storvify/api-client';
import { ADMIN_NOTE_MAX, canCloseForDeath } from '@storvify/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { useI18n } from '../i18n/i18n';
import { useScrollLock } from '../lib/use-scroll-lock';
import { Facts } from './customer-parts';
import { CloseIcon } from './icons';
import { alertClass } from './support-parts';

/** Luk en afdøds konto, så den, der er valgt i "Del bog", kan overtage bogen (docs/DOMAIN.md, "Giv bogen videre"). */
export function DeathPanel({ customerId, name, onClose }: { customerId: string; name: string; onClose: () => void }) {
  const { t } = useI18n();
  const preview = useDeathPreview(customerId);
  const close = useCloseAfterDeath(customerId);
  const [note, setNote] = useState('');
  const [seen, setSeen] = useState(false);
  useScrollLock();

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function submit(event: FormEvent) {
    event.preventDefault();
    close.mutate({ note: note.trim() }, { onSuccess: onClose });
  }

  const data = preview.data;
  const allowed = data !== undefined && canCloseForDeath(data);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <div className="sv-overlay absolute inset-0" onClick={onClose} />
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="death-title"
        className="relative flex max-h-[92dvh] w-full flex-col rounded-t-box border border-line bg-base-200 shadow-(--shadow-sheet) sm:max-w-2xl sm:rounded-box"
      >
        <header className="flex items-start justify-between gap-4 px-5 pt-6 sm:px-8 sm:pt-8">
          <div className="space-y-1">
            <h2 id="death-title" className="text-2xl font-bold">
              {t('death.title')}
            </h2>
            <p className="sv-muted text-[15px]">{t('death.lead')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('editor.close')}
            className="btn btn-circle shrink-0 border-0 bg-base-300 hover:bg-base-300/70"
          >
            <CloseIcon className="size-5" />
          </button>
        </header>
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-6 sm:px-8">
          {preview.isPending && <span className="loading loading-spinner" />}
          {preview.isError && <p className={alertClass}>{t('death.loadError')}</p>}
          {data && data.ready.length > 0 && (
            <section className="space-y-2">
              <h3 className="font-bold">{t('death.ready')}</h3>
              <Facts
                rows={data.ready.map(({ title, heir }) => [
                  title,
                  heir ? (heir.name ?? heir.email) : t('death.noHeir'),
                ])}
              />
            </section>
          )}
          {data && data.unfinished.length > 0 && (
            <section className="space-y-2">
              <h3 className="font-bold">{t('death.unfinished')}</h3>
              <ul className="text-[15px]">
                {data.unfinished.map((title, index) => (
                  <li key={index}>{title}</li>
                ))}
              </ul>
            </section>
          )}
          {data && !allowed && (
            <p className={alertClass}>{t(data.ready.length > 0 ? 'death.blocked' : 'death.none')}</p>
          )}
          {allowed && (
            <>
              <label className="block space-y-2">
                <span className="text-[15px] font-medium">{t('death.note')}</span>
                <textarea
                  className="textarea w-full"
                  rows={2}
                  required
                  maxLength={ADMIN_NOTE_MAX}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
                <span className="sv-muted block text-[15px]">{t('death.noteHelp')}</span>
              </label>
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={seen}
                  onChange={(event) => setSeen(event.target.checked)}
                  className="checkbox checkbox-primary shrink-0"
                />
                <span className="font-medium">{t('death.confirm', { name })}</span>
              </label>
              <p className="sv-muted text-[15px]">{t('death.after')}</p>
            </>
          )}
          {close.isError && <p className={alertClass}>{t('death.error')}</p>}
        </div>
        <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4 sm:px-8">
          <button type="button" onClick={onClose} className="btn btn-ghost">
            {t('issue.cancel')}
          </button>
          {allowed && (
            <button type="submit" disabled={!seen || !note.trim() || close.isPending} className="btn btn-primary">
              {t('death.submit')}
            </button>
          )}
        </footer>
      </form>
    </div>
  );
}
