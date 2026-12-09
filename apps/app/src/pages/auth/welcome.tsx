import { useProfile, useUpdateProfile } from '@storvify/api-client';
import {
  isProfileComplete,
  latestBirthDate,
  MIN_AGE,
  nextCoverColor,
  UpdateProfileSchema,
  type LegalDoc,
  PERSON_NAME_MAX,
} from '@storvify/shared';
import type { User } from '@supabase/supabase-js';
import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { AuthShell } from '../../components/auth/auth-shell';
import { FitTitle } from '../../components/book/fit-title';
import { FormError } from '../../components/ui/form-error';
import { LegalModal } from '../../components/ui/legal-modal';
import { LocaleSync } from '../../layout/locale-sync';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n } from '../../i18n/i18n';
import { supabase } from '../../lib/supabase';
import { useSession } from '../../lib/use-session';
import { providerName } from '../../lib/user';
import { newBookPath } from '../../lib/paths';

// Første skærm efter login: navn og fødselsdag, i samme ramme som login og opret
// konto (men uden billedet), så det føles som sidste trin af tilmeldingen. Der er ingen vej udenom
// (RequireProfile sender hertil), kun at logge ud, og bagefter går man direkte
// til ny bog. Kommer brugeren fra Google eller Apple, er fornavnet udfyldt.
// Fødselsdagen vælges i tre lister som i en app; umulige datoer som 31. april
// afvises af UpdateProfileSchema. Fluebenet for samtykke 1 (fortællingen) er
// påkrævet og står for sig selv. Vilkårene accepteres med "Fortsæt", og linkene
// i linjen over knappen åbner teksten i en modal. "Fortsæt" kan først trykkes,
// når alle felter er udfyldt og fluebenet er sat. På desktop står et bogomslag over
// overskriften i den farve, brugerens første bog får, og fornavnet står på det,
// mens det skrives ("Marc fortæller", som på den færdige bog).
const pad = (n: number) => String(n).padStart(2, '0');
const DAYS = Array.from({ length: 31 }, (_, i) => pad(i + 1));
const MONTHS = Array.from({ length: 12 }, (_, i) => pad(i + 1));
// Årene starter ved den yngste årgang, der kan være MIN_AGE år.
const newestYear = new Date().getFullYear() - MIN_AGE;
const YEARS = Array.from({ length: newestYear - 1900 + 1 }, (_, i) => String(newestYear - i));

export function Welcome() {
  const session = useSession();

  if (session === undefined) return <LoadingScreen />;
  if (!session) return <Navigate to="/login" replace />;
  return <WelcomeForm user={session.user} />;
}

function WelcomeForm({ user }: { user: User }) {
  const userId = user.id;
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const { data: profile, isPending } = useProfile(userId);
  const update = useUpdateProfile(userId);
  const [error, setError] = useState<string | null>(null);
  const [legalDoc, setLegalDoc] = useState<LegalDoc | 'storyConsent' | null>(null);
  // Fluebenet starter tomt, så formularen er aldrig klar fra start.
  const [ready, setReady] = useState(false);
  // Navnet, som det står i feltet lige nu; null til brugeren har skrevet i det.
  const [typedName, setTypedName] = useState<string | null>(null);

  if (isPending) return <LoadingScreen />;
  if (profile && isProfileComplete(profile)) return <Navigate to="/" replace />;

  const [year, month, day] = profile?.birthDate?.split('-') ?? [];
  const monthName = new Intl.DateTimeFormat(locale, { month: 'long' });
  const name = profile?.name ?? providerName(user)?.split(/\s+/)[0] ?? '';
  const coverName = (typedName ?? name).trim().split(/\s+/)[0];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const birthDate = `${form.get('year')}-${form.get('month')}-${form.get('day')}`;
    const input = UpdateProfileSchema.safeParse({
      name: form.get('name'),
      birthDate,
      storyConsent: form.get('storyConsent') === 'on',
      analyticsConsent: form.get('analyticsConsent') === 'on',
    });
    if (!input.success) {
      const tooYoung = birthDate > latestBirthDate();
      setError(tooYoung ? t('welcome.errorTooYoung', { age: MIN_AGE }) : t('welcome.errorInvalid'));
      return;
    }
    setError(null);
    update.mutate(input.data, {
      onSuccess: () => navigate(newBookPath(), { replace: true }),
      onError: () => setError(t('welcome.errorGeneric')),
    });
  }

  return (
    <AuthShell
      intro={
        <>
          <div
            aria-hidden
            className={`mb-10 hidden h-[300px] w-[222px] flex-col rounded-[6px_20px_20px_6px] border-l-[9px] px-7 py-8 lg:flex lg:short:mb-6 lg:short:h-[240px] lg:short:w-[178px] lg:short:px-5 lg:short:py-6 2xl:h-[360px] 2xl:w-[266px] sv-cover-${nextCoverColor(0)}`}
          >
            {coverName && (
              <FitTitle
                title={t('ready.by', { name: coverName })}
                className="sv-display text-[30px] leading-[1.15] tracking-normal lg:short:text-[24px] 2xl:text-[34px]"
              />
            )}
            <span className="mt-auto flex gap-2">
              <span className="size-2.5 rounded-full bg-(--sv-dot-1)" />
              <span className="size-2.5 rounded-full bg-(--sv-dot-2)" />
            </span>
          </div>
          <h1 className="sv-display text-2xl text-balance sm:text-4xl lg:text-5xl lg:short:text-4xl">{t('welcome.title')}</h1>
          <p className="mt-3 text-lg sv-muted lg:text-xl">{t('welcome.lead')}</p>
        </>
      }
      footer={
        <>
          {t('welcome.signedInAs', { email: user.email ?? '' })}{' '}
          <button
            type="button"
            onClick={() => supabase.auth.signOut()}
            className="link font-medium text-base-content"
          >
            {t('welcome.signOut')}
          </button>
        </>
      }
    >
      <LocaleSync userId={userId} />
      <form
        onSubmit={submit}
        onChange={(event) => setReady(event.currentTarget.checkValidity())}
        className="flex flex-col gap-2"
      >
        <fieldset className="fieldset">
          <legend className="fieldset-legend">
            <label htmlFor="welcome-name">{t('welcome.name')}</label>
          </legend>
          <input
            id="welcome-name"
            name="name"
            autoComplete="given-name"
            required
            maxLength={PERSON_NAME_MAX}
            defaultValue={name}
            onChange={(event) => setTypedName(event.currentTarget.value)}
            className="input input-lg lg:input-md lg:text-base 2xl:input-lg 2xl:text-lg w-full"
          />
        </fieldset>
        <fieldset className="fieldset">
          <legend className="fieldset-legend">{t('welcome.birthDate')}</legend>
          <div className="grid grid-cols-[1fr_2fr_1.4fr] gap-2">
            <select
              name="day"
              aria-label={t('welcome.day')}
              autoComplete="bday-day"
              required
              defaultValue={day ?? ''}
              className="select select-lg lg:select-md lg:text-base 2xl:select-lg 2xl:text-lg w-full"
            >
              <option value="" disabled>
                {t('welcome.day')}
              </option>
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {Number(d)}
                </option>
              ))}
            </select>
            <select
              name="month"
              aria-label={t('welcome.month')}
              autoComplete="bday-month"
              required
              defaultValue={month ?? ''}
              className="select select-lg lg:select-md lg:text-base 2xl:select-lg 2xl:text-lg w-full"
            >
              <option value="" disabled>
                {t('welcome.month')}
              </option>
              {MONTHS.map((m) => (
                <option key={m} value={m}>
                  {monthName.format(new Date(2000, Number(m) - 1, 1))}
                </option>
              ))}
            </select>
            <select
              name="year"
              aria-label={t('welcome.year')}
              autoComplete="bday-year"
              required
              defaultValue={year ?? ''}
              className="select select-lg lg:select-md lg:text-base 2xl:select-lg 2xl:text-lg w-full"
            >
              <option value="" disabled>
                {t('welcome.year')}
              </option>
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </fieldset>
        <p className="text-[15px] leading-normal sv-muted">{t('welcome.note')}</p>

        {/* De to samtykker står som rækker under en streg, ikke som kort i kortet. */}
        <div className="mt-4 flex flex-col gap-4 border-t border-base-300 pt-5 lg:short:pt-4 text-sm leading-normal">
          {/* Samtykke 1: påkrævet, aldrig sat på forhånd og aldrig en del af
              vilkårene (docs/DOMAIN.md, "Samtykke"). Kort her; leverandørerne
              og resten står i modalen. */}
          <div className="flex items-start gap-3">
            <input
              id="welcome-story-consent"
              type="checkbox"
              name="storyConsent"
              required
              className="checkbox checkbox-primary mt-0.5 shrink-0"
            />
            <div>
              <label htmlFor="welcome-story-consent" className="cursor-pointer">
                {t('welcome.storyConsent')}
              </label>{' '}
              <button type="button" className="link font-medium" onClick={() => setLegalDoc('storyConsent')}>
                {t('welcome.storyRead')}
              </button>
            </div>
          </div>

          {/* Valgfrit og ikke sat på forhånd (docs/DOMAIN.md, "Samtykke"). */}
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" name="analyticsConsent" className="checkbox checkbox-primary shrink-0" />
            <span className="flex flex-col gap-0.5">
              <span className="font-medium">
                {t('welcome.analytics')} <span className="sv-muted font-normal">{t('welcome.optional')}</span>
              </span>
              <span className="sv-muted text-[13px] leading-snug">{t('welcome.analyticsHint')}</span>
            </span>
          </label>
        </div>

        {/* Vilkårene accepteres med knappen; det er kun samtykket, der kræver et flueben. */}
        <p className="mt-5 lg:short:mt-4 text-sm leading-normal sv-muted">
          {t('welcome.termsBefore')}{' '}
          <button type="button" className="link font-medium text-base-content" onClick={() => setLegalDoc('terms')}>
            {t('welcome.termsLink')}
          </button>{' '}
          {t('welcome.termsMiddle')}{' '}
          <button type="button" className="link font-medium text-base-content" onClick={() => setLegalDoc('privacy')}>
            {t('welcome.privacyLink')}
          </button>
          .
        </p>

        {error && <FormError>{error}</FormError>}
        <button
          type="submit"
          className="btn btn-primary btn-lg lg:btn-md lg:text-base 2xl:btn-lg 2xl:text-lg mt-2 w-full"
          disabled={!ready || update.isPending}
        >
          {t(update.isPending ? 'welcome.submitting' : 'welcome.submit')}
        </button>
      </form>
      {legalDoc && <LegalModal doc={legalDoc} onClose={() => setLegalDoc(null)} />}
    </AuthShell>
  );
}
