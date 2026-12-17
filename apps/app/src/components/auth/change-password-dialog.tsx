import type { User } from '@supabase/supabase-js';
import { motion } from 'motion/react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/i18n';
import { hasPassword, updateWithCurrentPassword } from '../../lib/current-password';
import { PASSWORD_MIN_LENGTH } from '@storvify/shared';
import { supabase } from '../../lib/supabase';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { FormError } from '../ui/form-error';

// Skift adgangskode fra indstillinger. Samme ramme som de andre dialoger: i
// midten på desktop og som et ark fra bunden på mobil.
export function ChangePasswordDialog({ user, onClose, onSaved }: { user: User; onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const create = !hasPassword(user);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password'));
    setError(null);
    setPending(true);
    const result = create
      ? (await supabase.auth.updateUser({ password, data: { has_password: true } })).error
      : await updateWithCurrentPassword(user.email ?? '', String(form.get('current')), { password });
    setPending(false);
    if (result) {
      setError(
        t(
          result === 'wrong-current'
            ? 'changePassword.errorCurrent'
            : result.code === 'same_password'
              ? 'newPassword.errorSame'
              : result.code === 'weak_password'
                ? 'signup.errorWeakPassword'
                : result.code === 'reauthentication_needed'
                  ? 'changePassword.errorReauth'
                  : 'verify.errorGeneric',
        ),
      );
      return;
    }
    onSaved();
    ref.current?.close();
  }

  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" aria-labelledby="change-password-title" onClose={onClose}>
      <motion.form
        {...drag.sheet}
        onSubmit={submit}
        className="modal-box flex flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-md sm:p-8"
      >
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <h2 id="change-password-title" className="text-22 font-bold leading-tight">
          {t(create ? 'changePassword.titleCreate' : 'changePassword.title')}
        </h2>
        {create && <p className="sv-muted mt-2">{t('changePassword.leadCreate')}</p>}
        {/* Mailen står skjult, så adgangskodeadministratorer gemmer den nye på den rigtige konto. */}
        <input type="email" name="email" autoComplete="username" value={user.email ?? ''} readOnly hidden />
        {!create && (
          <fieldset className="fieldset mt-4">
            <legend className="fieldset-legend">
              <label htmlFor="change-password-current">{t('changePassword.current')}</label>
            </legend>
            <input
              id="change-password-current"
              name="current"
              type="password"
              autoComplete="current-password"
              required
              autoFocus
              className="input input-lg w-full text-[17px]"
            />
          </fieldset>
        )}
        <fieldset className="fieldset mt-4">
          <legend className="fieldset-legend">
            <label htmlFor="change-password-new">{t('newPassword.password')}</label>
          </legend>
          <input
            id="change-password-new"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={PASSWORD_MIN_LENGTH}
            required
            autoFocus={create}
            className="input input-lg w-full text-[17px]"
          />
          <p className="label">{t('signup.passwordHint', { min: PASSWORD_MIN_LENGTH })}</p>
        </fieldset>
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
            {t(pending ? 'changePassword.saving' : 'changePassword.save')}
          </button>
        </div>
      </motion.form>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('changePassword.cancel')}</button>
      </form>
    </dialog>
  );
}
