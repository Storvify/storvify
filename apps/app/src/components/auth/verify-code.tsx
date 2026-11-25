import { useEffect, useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/i18n';
import { supabase } from '../../lib/supabase';
import { FormError } from '../ui/form-error';
import { sendResetEmail } from './reset-password';

// Skal passe med "Email OTP length" i Supabase (Authentication → Email).
const OTP_LENGTH = 6;
// Supabase afviser en ny kode til samme mail inden for 60 sekunder.
const RESEND_SECONDS = 60;
// Login og opret konto deler kodetrinnet for en ubekræftet mail.
export const SIGNUP_EMAIL_KEY = 'storvify.verifyEmail';

// Mailen, der venter på en kode. Den gemmes i sessionStorage under key, fordi
// mobilen ofte genindlæser fanen, når brugeren har været i mailappen efter
// koden, og så skal kodetrinnet stadig stå der. Lageret kan være spærret
// (privat vindue).
export function usePendingEmail(key: string) {
  const [email, setEmailState] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  });

  function setEmail(next: string | null) {
    setEmailState(next);
    try {
      if (next) sessionStorage.setItem(key, next);
      else sessionStorage.removeItem(key);
    } catch {
      // Kodetrinnet overlever så ikke en genindlæsning.
    }
  }

  return [email, setEmail] as const;
}

// Kodetrinnet efter opret konto, efter login med en mail, der ikke er bekræftet
// endnu (signup), når adgangskoden er glemt (recovery), og når mailen skiftes i
// indstillinger (email_change, koden går til den nye mail). Koden er lige sendt,
// når trinnet vises. Alle typer giver en session, når koden passer.
export function VerifyCode({
  email,
  type,
  onBack,
  onVerified,
}: {
  email: string;
  type: 'signup' | 'recovery' | 'email_change';
  onBack: () => void;
  onVerified?: () => void;
}) {
  const { t } = useI18n();
  const [code, setCode] = useState('');
  const [pending, setPending] = useState<'verify' | 'resend' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (cooldown === 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function verify(token: string) {
    setError(null);
    setNotice(null);
    setPending('verify');
    const { error } = await supabase.auth.verifyOtp({ email, token, type });
    // Ved succes sender useSession brugeren videre; knappen forbliver optaget.
    if (error) {
      setError(t(error.code === 'otp_expired' ? 'verify.errorCode' : 'verify.errorGeneric'));
      setCode('');
      setPending(null);
      return;
    }
    onVerified?.();
  }

  function onChange(value: string) {
    const digits = value.replace(/\D/g, '').slice(0, OTP_LENGTH);
    setCode(digits);
    // Hele koden er tastet eller indsat: bekræft uden et ekstra klik.
    if (digits.length === OTP_LENGTH && pending === null) void verify(digits);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.length === OTP_LENGTH) void verify(code);
  }

  async function resend() {
    setError(null);
    setNotice(null);
    setPending('resend');
    // resend kender ikke recovery; en ny nulstilling sender en ny kode.
    const { error } =
      type === 'recovery'
        ? await sendResetEmail(email)
        : await supabase.auth.resend({ type, email });
    setPending(null);
    if (error) {
      setError(t('verify.errorGeneric'));
      return;
    }
    setNotice(t('verify.resent'));
    setCooldown(RESEND_SECONDS);
  }

  const busy = pending !== null;

  return (
    <>
      <h1 className="sv-display text-4xl lg:text-3xl 2xl:text-4xl">{t('verify.title')}</h1>
      <p className="mt-2 text-lg sv-muted lg:text-base 2xl:text-lg">{t('verify.lead', { length: OTP_LENGTH })}</p>
      <p className="mt-1 text-lg font-medium lg:text-base 2xl:text-lg break-all">{email}</p>

      <form onSubmit={onSubmit} className="mt-8 flex flex-col items-center gap-6 lg:items-start">
        {/* daisyUI tæller felterne ud fra antallet af span'er, så der må ikke stå andre. */}
        {/* Felternes hjørner følger inputfelterne, ikke knappernes pilleform. */}
        <label className="otp otp-xl otp-primary [--radius-field:var(--radius-input)]">
          {Array.from({ length: OTP_LENGTH }, (_, i) => (
            <span key={i} />
          ))}
          <input
            name="code"
            aria-label={t('verify.code')}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={OTP_LENGTH}
            pattern={`[0-9]{${OTP_LENGTH}}`}
            required
            autoFocus
            disabled={pending === 'verify'}
            value={code}
            onChange={(event) => onChange(event.target.value)}
          />
        </label>

        {error && <FormError>{error}</FormError>}
        {notice && !error && <p className="text-center">{notice}</p>}

        <button type="submit" className="btn btn-primary btn-lg lg:btn-md lg:text-base 2xl:btn-lg 2xl:text-lg w-full" disabled={busy || code.length < OTP_LENGTH}>
          {pending === 'verify' && <span className="loading loading-spinner loading-sm" />}
          {pending === 'verify' ? t('verify.verifying') : t('verify.submit')}
        </button>
      </form>

      <div className="mt-6 flex items-center justify-between gap-4">
        <button type="button" className="link sv-muted" disabled={busy} onClick={onBack}>
          {t('verify.changeEmail')}
        </button>
        {cooldown > 0 ? (
          <span className="sv-muted tabular-nums">{t('verify.resendIn', { seconds: cooldown })}</span>
        ) : (
          <button type="button" className="link font-medium" disabled={busy} onClick={resend}>
            {pending === 'resend' && <span className="loading loading-spinner loading-xs mr-2" />}
            {t('verify.resend')}
          </button>
        )}
      </div>
    </>
  );
}
