import { useChangeBookAccess } from '@storvify/api-client';
import { HEIR_CONSENT_VERSION, type BookAccess } from '@storvify/shared';
import { useState, type MouseEvent } from 'react';
import { useI18n } from '../../i18n/i18n';
import { HandoverDetailsLink } from '../account/handover-details';
import { FormError } from '../ui/form-error';

const button = 'btn h-11 shrink-0 rounded-full border-0 bg-base-300 px-5 text-base font-bold';

// Hvem der skal passe på bogen efter ejeren, i "Del bog" (docs/DOMAIN.md, "Giv
// bogen videre"). Kun en, der har adgang, og kun med et flueben for sig.
export function HeirSection({
  bookId,
  access,
  onRead,
}: {
  bookId: string;
  access: BookAccess;
  onRead: (event: MouseEvent<HTMLElement>) => void;
}) {
  const { t } = useI18n();
  const { setHeir } = useChangeBookAccess(bookId);
  const [choosing, setChoosing] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  if (!access.canChooseHeir || access.people.length === 0) return null;

  const people = access.people.map((person) => ({
    id: person.userId,
    name: person.name ?? person.email ?? t('family.someone'),
    heir: person.heir,
  }));
  const heir = people.find((person) => person.heir);
  const next = people.find((person) => person.id === chosen);

  const open = () => {
    setHeir.reset();
    setChosen(null);
    setConsent(false);
    setChoosing(true);
  };

  return (
    <section className="flex flex-col gap-4 rounded-box bg-base-200 p-5">
      <div className="flex flex-col gap-1">
        <h3 className="text-17 font-bold">{t('heir.title')}</h3>
        {heir && !choosing && <p className="font-medium [overflow-wrap:anywhere]">{heir.name}</p>}
        <p className="sv-muted text-15">{t('heir.lead')}</p>
      </div>
      {choosing ? (
        <>
          <div role="radiogroup" aria-label={t('heir.title')} className="flex flex-col gap-2">
            {people.map(({ id, name }) => (
              <label
                key={id}
                className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-[16px] px-4 py-3 ${chosen === id ? 'bg-primary/10' : 'bg-base-100'}`}
              >
                <input
                  type="radio"
                  name={`heir-${bookId}`}
                  checked={chosen === id}
                  // Fluebenet nævner personen, så et nyt valg kræver et nyt ja.
                  onChange={() => {
                    setChosen(id);
                    setConsent(false);
                  }}
                  className="radio radio-primary shrink-0 bg-base-100"
                />
                <span className="min-w-0 font-medium leading-snug [overflow-wrap:anywhere]">{name}</span>
              </label>
            ))}
          </div>
          {next && (
            <div className="flex flex-col">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  className="checkbox checkbox-primary shrink-0"
                />
                <span className="min-w-0 font-medium leading-snug [overflow-wrap:anywhere]">{t('heir.consent', { name: next.name })}</span>
              </label>
              <HandoverDetailsLink onClick={onRead} />
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!next || !consent || setHeir.isPending}
              onClick={() =>
                setHeir.mutate(
                  { userId: next!.id, consentVersion: HEIR_CONSENT_VERSION },
                  { onSuccess: () => setChoosing(false) },
                )
              }
              className="btn btn-primary h-11 rounded-full px-6 text-base font-bold"
            >
              {t('heir.save')}
            </button>
            <button
              type="button"
              disabled={setHeir.isPending}
              onClick={() => setChoosing(false)}
              className="btn btn-ghost h-11 rounded-full px-4 text-base"
            >
              {t('family.cancel')}
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={open} className={button}>
            {t(heir ? 'heir.change' : 'heir.choose')}
          </button>
          {heir && (
            <button
              type="button"
              disabled={setHeir.isPending}
              onClick={() => setHeir.mutate({ userId: null })}
              className="btn btn-ghost h-11 rounded-full px-4 text-base"
            >
              {t('heir.clear')}
            </button>
          )}
        </div>
      )}
      {setHeir.isError && <FormError>{t('family.error')}</FormError>}
    </section>
  );
}
