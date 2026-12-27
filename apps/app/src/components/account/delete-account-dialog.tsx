import { hasStatus, useCloseAccount, useHandoverOptions, useMyCredit } from '@storvify/api-client';
import { chosenHandovers, formatPrice, handoverReady, heirChoices, type HandoverChoices } from '@storvify/shared';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n/i18n';
import { supabase } from '../../lib/supabase';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { FormError } from '../ui/form-error';
import { HandoverChoice } from './handover-choice';
import { HandoverDetails, HandoverDetailsLink, useHandoverDetails } from './handover-details';

// Slet konto fra indstillinger (docs/DOMAIN.md, "Sletning af konto"), samme
// indhold som delete-account-sheet.tsx i mobilappen. Viser, hvad der forsvinder,
// og kræver et flueben. Kontoen lukkes med det samme og kan åbnes igen ved at
// logge ind inden fristen. Kan familien læse en færdig bog, vælger brugeren
// først, om den skal gives videre.
export function DeleteAccountDialog({ userId, onClose }: { userId: string; onClose: () => void }) {
  const { t, locale } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  const queryClient = useQueryClient();
  const credit = useMyCredit(userId).data?.filter(({ amount }) => amount > 0) ?? [];
  const closeAccount = useCloseAccount();
  const [understood, setUnderstood] = useState(false);
  const { data: options, isError: optionsFailed } = useHandoverOptions(userId);
  const [changed, setChanged] = useState<HandoverChoices>({});
  // Den, der er valgt i "Del bog", er valgt på forhånd. Fluebenet sættes altid her.
  const choices = { ...heirChoices(options ?? []), ...changed };
  const [consent, setConsent] = useState(false);
  const [chosen, setChosen] = useState(false);
  const details = useHandoverDetails();
  const handovers = chosenHandovers(choices);
  const choosing = !!options?.length && !chosen;
  const lost = [
    ...(handovers.length > 0
      ? [t('deleteAccount.otherAnswers'), t('deleteAccount.otherBooks')]
      : [t('deleteAccount.books'), t('deleteAccount.family')]),
    t('deleteAccount.voice'),
    ...credit.map((money) => t('deleteAccount.credit', { amount: formatPrice(money, locale) })),
  ];

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  function submit() {
    closeAccount.mutate({ handovers }, {
      onSuccess: async () => {
        await supabase.auth.signOut({ scope: 'local' });
        // Ellers viser et nyt login i samme fane appen med den gamle profil,
        // før den lukkede konto er hentet.
        queryClient.clear();
      },
    });
  }

  // Træk ned i håndtaget for at lukke (mobil).
  const handle = (
    <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
      <SheetHandle />
    </div>
  );

  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" aria-labelledby="delete-account-title" onClose={onClose}>
      <motion.div {...drag.sheet} className="modal-box flex flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-lg sm:p-8">
        {details.reading && <HandoverDetails handle={handle} onBack={details.back} />}
        <div className={details.reading ? 'hidden' : 'contents'}>
          {handle}
          <h2 id="delete-account-title" className="text-22 font-bold leading-tight">
            {t('deleteAccount.title')}
          </h2>
          {choosing ? (
            <>
              <div className="mt-5 flex flex-col gap-7">
                {options.map((option) => (
                  <HandoverChoice
                    key={option.bookId}
                    option={option}
                    choices={choices}
                    onChoose={(toUserId) => setChanged({ ...changed, [option.bookId]: toUserId })}
                  />
                ))}
              </div>
              {handovers.length > 0 && (
                <div className="mt-6 flex flex-col">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(event) => setConsent(event.target.checked)}
                      className="checkbox checkbox-primary shrink-0"
                    />
                    <span className="font-medium">{t('handover.consent')}</span>
                  </label>
                  <HandoverDetailsLink onClick={details.open} />
                </div>
              )}
              <div className="modal-action mt-6 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => ref.current?.close()} className="btn btn-lg btn-ghost">
                  {t('deleteAccount.cancel')}
                </button>
                <button
                  type="button"
                  disabled={!handoverReady(options, choices, consent)}
                  onClick={() => setChosen(true)}
                  className="btn btn-lg btn-primary font-bold"
                >
                  {t('handover.next')}
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="mt-2 leading-relaxed">{t('deleteAccount.lead')}</p>
              <ul className="mt-4 flex list-disc flex-col gap-2 pl-5 leading-relaxed">
                {lost.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <p className="sv-muted mt-4 text-15">{t('deleteAccount.kept')}</p>
              <label className="mt-5 flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={understood}
                  onChange={(event) => setUnderstood(event.target.checked)}
                  className="checkbox checkbox-primary shrink-0"
                />
                <span className="font-medium">{t('deleteAccount.confirm')}</span>
              </label>
              {(closeAccount.isError || optionsFailed) && (
                <div className="mt-4">
                  <FormError>
                    {t(hasStatus(closeAccount.error, 403) ? 'deleteAccount.staff' : 'deleteAccount.error')}
                  </FormError>
                </div>
              )}
              <div className="modal-action mt-6 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button type="button" disabled={closeAccount.isPending} onClick={() => ref.current?.close()} className="btn btn-lg btn-ghost">
                  {t('deleteAccount.cancel')}
                </button>
                <button
                  type="button"
                  disabled={!understood || !options || closeAccount.isPending}
                  onClick={submit}
                  className="btn btn-lg btn-error font-bold"
                >
                  {t(closeAccount.isPending ? 'deleteAccount.submitting' : 'deleteAccount.submit')}
                </button>
              </div>
            </>
          )}
        </div>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('deleteAccount.cancel')}</button>
      </form>
    </dialog>
  );
}
