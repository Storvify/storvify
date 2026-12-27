import { isAppleRelayEmail } from '@storvify/shared';
import type { User } from '@supabase/supabase-js';
import { motion } from 'motion/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/i18n';
import { hasPassword, updateWithCurrentPassword } from '../../lib/current-password';
import { supabase } from '../../lib/supabase';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { FormError } from '../ui/form-error';
import { VerifyCode } from './verify-code';

// Skift mail fra indstillinger, i to trin: ny mail og adgangskode, så koden fra
// den nye mail. Supabase skifter først mailen, når koden passer, så indtil da
// logger brugeren stadig ind med den gamle. "Secure email change" er slået fra i
// Supabase, så kun den nye mail får en kode (skabelonen "Change email address").
export function ChangeEmailDialog({ user, onClose, onSaved }: { user: User; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const withPassword = hasPassword(user);
  const hidden = isAppleRelayEmail(user.email);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email')).trim().toLowerCase();
    setError(null);
    if (email === user.email?.toLowerCase()) return setError(t('changeEmail.errorSame'));
    setPending(true);
    const result = withPassword
      ? await updateWithCurrentPassword(user.email ?? '', String(form.get('current')), { email })
      : (await supabase.auth.updateUser({ email })).error;
    setPending(false);
    if (result) {
      setError(
        t(
          result === 'wrong-current'
            ? 'changePassword.errorCurrent'
            : result.code === 'email_exists'
              ? 'changeEmail.errorTaken'
              : result.code === 'over_email_send_rate_limit'
                ? 'changeEmail.errorRate'
                : 'verify.errorGeneric',
        ),
      );
      return;
    }
    setSentTo(email);
  }

  function verified() {
    onSaved();
    ref.current?.close();
  }

  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" aria-labelledby="change-email-title" onClose={onClose}>
      <motion.div
        {...drag.sheet}
        className="modal-box flex flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-md sm:p-8"
      >
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        {sentTo ? (
          <div id="change-email-title">
            <VerifyCode email={sentTo} type="email_change" onBack={() => setSentTo(null)} onVerified={verified} />
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col">
            <h2 id="change-email-title" className="text-22 font-bold leading-tight">
              {t(hidden ? 'changeEmail.hiddenTitle' : 'changeEmail.title')}
            </h2>
            <p className="sv-muted mt-2">{t(hidden ? 'changeEmail.hiddenLead' : 'changeEmail.lead')}</p>
            <fieldset className="fieldset mt-4">
              <legend className="fieldset-legend">
                <label htmlFor="change-email-new">{t('changeEmail.new')}</label>
              </legend>
              <input
                id="change-email-new"
                name="email"
                type="email"
                autoComplete="email"
                required
                autoFocus
                className="input input-lg w-full text-[17px]"
              />
            </fieldset>
            {withPassword && (
              <fieldset className="fieldset mt-4">
                <legend className="fieldset-legend">
                  <label htmlFor="change-email-current">{t('changePassword.current')}</label>
                </legend>
                <input
                  id="change-email-current"
                  name="current"
                  type="password"
                  autoComplete="current-password"
                  required
                  className="input input-lg w-full text-[17px]"
                />
              </fieldset>
            )}
            {error && (
              <div className="mt-3">
                <FormError>{error}</FormError>
              </div>
            )}
            <div className="modal-action mt-6 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => ref.current?.close()} className="btn btn-lg btn-ghost">
                {t('changePassword.cancel')}
              </button>
              <button type="submit" disabled={pending} className="btn btn-lg btn-primary font-bold">
                {pending && <span className="loading loading-spinner loading-sm" />}
                {t(pending ? 'changeEmail.submitting' : 'changeEmail.submit')}
              </button>
            </div>
          </form>
        )}
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('changePassword.cancel')}</button>
      </form>
    </dialog>
  );
}
