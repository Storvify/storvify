import { useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/i18n';
import { PASSWORD_MIN_LENGTH, supabase } from '../../lib/supabase';
import { FormError } from '../ui/form-error';

// Mailen til nulstilling viser kun koden (supabase/templates/reset-password.html).
// Et link fra en ældre mail lander på
// /reset-password på den adresse, mailen blev bestilt fra, så en mail bestilt
// fra localhost også fører tilbage til localhost. Adressen skal stå under
// Redirect URLs i Supabase, ellers bruger Supabase Site URL.
export function sendResetEmail(email: string) {
  return supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
}

// Første trin i glemt adgangskode: mailen, koden skal sendes til. Supabase
// svarer ens, uanset om mailen har en konto, så ingen kan slå konti op her.
// Skabelonen "Reset password" i Supabase skal vise koden ({{ .Token }}).
export function ForgotPassword({ onBack, onSent }: { onBack: () => void; onSent: (email: string) => void }) {
  const { t } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get('email'));
    setError(null);
    setPending(true);
    const { error } = await sendResetEmail(email);
    setPending(false);
    if (error) {
      setError(t('verify.errorGeneric'));
      return;
    }
    onSent(email);
  }

  return (
    <>
      <h1 className="sv-display text-4xl lg:text-3xl 2xl:text-4xl">{t('forgot.title')}</h1>
      <p className="mt-2 text-lg sv-muted lg:text-base 2xl:text-lg">{t('forgot.lead')}</p>

      <form onSubmit={send} className="mt-6 flex flex-col gap-2 sm:mt-8">
        <fieldset className="fieldset">
          <legend className="fieldset-legend">
            <label htmlFor="forgot-email">{t('login.email')}</label>
          </legend>
          <input
            id="forgot-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            autoFocus
            className="input input-lg lg:input-md lg:text-base 2xl:input-lg 2xl:text-lg w-full"
            placeholder={t('login.emailPlaceholder')}
          />
        </fieldset>
        {error && (
          <div className="mt-2">
            <FormError>{error}</FormError>
          </div>
        )}
        <button type="submit" className="btn btn-primary btn-lg lg:btn-md lg:text-base 2xl:btn-lg 2xl:text-lg mt-4 w-full" disabled={pending}>
          {pending && <span className="loading loading-spinner loading-sm" />}
          {pending ? t('forgot.submitting') : t('forgot.submit')}
        </button>
      </form>

      <button type="button" className="link sv-muted mt-6" disabled={pending} onClick={onBack}>
        {t('forgot.back')}
      </button>
    </>
  );
}

// Sidste trin: koden eller linket passede, og brugeren har en session. Den nye adgangskode
// gemmes på den session.
export function NewPassword({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const { error } = await supabase.auth.updateUser({ password: String(new FormData(event.currentTarget).get('password')) });
    setPending(false);
    if (error) {
      setError(
        t(
          error.code === 'same_password'
            ? 'newPassword.errorSame'
            : error.code === 'weak_password'
              ? 'signup.errorWeakPassword'
              : 'verify.errorGeneric',
        ),
      );
      return;
    }
    onDone();
  }

  return (
    <>
      <h1 className="sv-display text-4xl lg:text-3xl 2xl:text-4xl">{t('newPassword.title')}</h1>
      <p className="mt-2 text-lg sv-muted lg:text-base 2xl:text-lg">{t('newPassword.lead')}</p>

      <form onSubmit={save} className="mt-6 flex flex-col gap-2 sm:mt-8">
        <fieldset className="fieldset">
          <legend className="fieldset-legend">
            <label htmlFor="new-password">{t('newPassword.password')}</label>
          </legend>
          <input
            id="new-password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={PASSWORD_MIN_LENGTH}
            required
            autoFocus
            className="input input-lg lg:input-md lg:text-base 2xl:input-lg 2xl:text-lg w-full"
          />
          <p className="label">{t('signup.passwordHint', { min: PASSWORD_MIN_LENGTH })}</p>
        </fieldset>
        {error && (
          <div className="mt-2">
            <FormError>{error}</FormError>
          </div>
        )}
        <button type="submit" className="btn btn-primary btn-lg lg:btn-md lg:text-base 2xl:btn-lg 2xl:text-lg mt-4 w-full" disabled={pending}>
          {pending && <span className="loading loading-spinner loading-sm" />}
          {pending ? t('newPassword.submitting') : t('newPassword.submit')}
        </button>
      </form>
    </>
  );
}
