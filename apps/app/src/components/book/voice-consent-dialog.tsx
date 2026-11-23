import { useGiveVoiceConsent } from '@storvify/api-client';
import { VOICE_CONSENT_VERSION } from '@storvify/shared';
import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { useI18n } from '../../i18n/i18n';
import { FormError } from '../ui/form-error';
import { CheckIcon } from '../icons';

const ASKED_KEY = (bookId: string) => `storvify.voiceAsked.${bookId}`;

// Er spørgsmålet besvaret for bogen på denne enhed, vises det ikke igen ved en
// genindlæsning. Lageret kan være spærret (privat vindue); så vises det igen.
export function voiceAsked(bookId: string) {
  try {
    return localStorage.getItem(ASKED_KEY(bookId)) === '1';
  } catch {
    return false;
  }
}

function markVoiceAsked(bookId: string) {
  try {
    localStorage.setItem(ASKED_KEY(bookId), '1');
  } catch {
    // Intet gemt; spørgsmålet kan komme igen.
  }
}

// Første gang samtykke 2 spørges om: før mini-guiden, når kontoen ikke har
// sagt ja (docs/STORY_FLOW.md, "Samtykke"). Ja og nej har samme vægt, og der
// er intet flueben på forhånd. Et nej gemmes ikke; spørgsmålet kommer igen i
// købsboksen på smagsprøven.
export function VoiceConsentDialog({
  bookId,
  open,
  onDone,
}: {
  bookId: string;
  open: boolean;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => dialogRef.current?.close());
  const consent = useGiveVoiceConsent(bookId);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function finish() {
    markVoiceAsked(bookId);
    onDone();
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal modal-bottom sm:modal-middle"
      aria-labelledby="voice-consent-title"
      onClose={() => open && finish()}
    >
      <motion.div {...drag.sheet} className="modal-box flex max-h-[90dvh] flex-col gap-0 bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-lg sm:p-8">
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <h2 id="voice-consent-title" className="sv-display text-[28px] leading-tight">
          {t('voiceConsent.title')}
        </h2>
        <p className="mt-3 text-[17px] leading-relaxed sv-muted">{t('voiceConsent.text')}</p>
        <ul className="mt-5 flex flex-col gap-3 text-base leading-snug">
          {(['voice.point.own', 'voice.point.delete', 'voice.point.withdraw'] as const).map(
            (key) => (
              <li key={key} className="flex gap-3">
                <CheckIcon className="mt-0.5 size-5 shrink-0" />
                {t(key)}
              </li>
            ),
          )}
        </ul>
        <p className="mt-5 rounded-xl border border-base-300 bg-base-200 p-4 text-base leading-relaxed">
          {t('voice.consent')}
        </p>
        <p className="mt-3 text-sm sv-muted">{t('voiceConsent.later')}</p>
        {consent.isError && <FormError>{t('voice.error')}</FormError>}

        {/* Ja og nej har samme størrelse; nej er ikke gemt væk. */}
        <div className="modal-action mt-6 flex-col-reverse gap-2 sm:flex-row">
          <button
            type="button"
            onClick={finish}
            disabled={consent.isPending}
            className="btn border-0 bg-base-200 hover:bg-base-300 btn-lg flex-1 text-lg font-medium"
          >
            {t('voiceConsent.no')}
          </button>
          <button
            type="button"
            onClick={() =>
              consent.mutate({ consentVersion: VOICE_CONSENT_VERSION }, { onSuccess: finish })
            }
            disabled={consent.isPending}
            className="btn btn-primary btn-lg flex-1 text-lg font-medium"
          >
            {consent.isPending && <span className="loading loading-spinner loading-sm" />}
            {t('voiceConsent.yes')}
          </button>
        </div>
      </motion.div>
    </dialog>
  );
}
