import { useProfile, useUpdateProfile } from '@storvify/api-client';
import { isProfileComplete, UpdateProfileSchema } from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { FormError } from '../components/auth-shell';
import { useI18n } from '../i18n/i18n';
import { useSession } from '../lib/use-session';

// Første skærm efter login: navn og fødselsdag. Der er ingen vej tilbage eller
// udenom (RequireProfile sender hertil), og bagefter går man direkte til ny bog.
// Fødselsdagen vælges i tre lister som i en app; umulige datoer som 31. april
// afvises af UpdateProfileSchema.
const pad = (n: number) => String(n).padStart(2, '0');
const DAYS = Array.from({ length: 31 }, (_, i) => pad(i + 1));
const MONTHS = Array.from({ length: 12 }, (_, i) => pad(i + 1));
const thisYear = new Date().getFullYear();
const YEARS = Array.from({ length: thisYear - 1900 + 1 }, (_, i) => String(thisYear - i));

export function Onboarding() {
  const session = useSession();

  if (session === undefined) return null;
  if (!session) return <Navigate to="/login" replace />;
  return <OnboardingForm userId={session.user.id} />;
}

function OnboardingForm({ userId }: { userId: string }) {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const { data: profile, isPending } = useProfile(userId);
  const update = useUpdateProfile(userId);
  const [error, setError] = useState<string | null>(null);

  if (isPending) return null;
  if (profile && isProfileComplete(profile)) return <Navigate to="/" replace />;

  const [year, month, day] = profile?.birthDate?.split('-') ?? [];
  const monthName = new Intl.DateTimeFormat(locale, { month: 'long' });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = UpdateProfileSchema.safeParse({
      name: form.get('name'),
      birthDate: `${form.get('year')}-${form.get('month')}-${form.get('day')}`,
    });
    if (!input.success) {
      setError(t('onboarding.errorInvalid'));
      return;
    }
    setError(null);
    update.mutate(input.data, {
      onSuccess: () => navigate('/books/create', { replace: true }),
      onError: () => setError(t('onboarding.errorGeneric')),
    });
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-14 pb-8">
      <h1 className="sv-display text-[32px] leading-tight">{t('onboarding.title')}</h1>
      <p className="mt-2 text-[17px] leading-relaxed sv-muted">{t('onboarding.lead')}</p>

      <form onSubmit={submit} className="sv-step-in mt-7 flex flex-1 flex-col">
        <fieldset className="fieldset">
          <legend className="fieldset-legend">
            <label htmlFor="onboarding-name">{t('onboarding.name')}</label>
          </legend>
          <input
            id="onboarding-name"
            name="name"
            autoComplete="given-name"
            required
            maxLength={100}
            defaultValue={profile?.name ?? ''}
            className="input input-lg w-full"
          />
        </fieldset>
        <fieldset className="fieldset mt-3">
          <legend className="fieldset-legend">{t('onboarding.birthDate')}</legend>
          <div className="grid grid-cols-[1fr_2fr_1.4fr] gap-2">
            <select
              name="day"
              aria-label={t('onboarding.day')}
              autoComplete="bday-day"
              required
              defaultValue={day ?? ''}
              className="select select-lg w-full"
            >
              <option value="" disabled>
                {t('onboarding.day')}
              </option>
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {Number(d)}
                </option>
              ))}
            </select>
            <select
              name="month"
              aria-label={t('onboarding.month')}
              autoComplete="bday-month"
              required
              defaultValue={month ?? ''}
              className="select select-lg w-full"
            >
              <option value="" disabled>
                {t('onboarding.month')}
              </option>
              {MONTHS.map((m) => (
                <option key={m} value={m}>
                  {monthName.format(new Date(2000, Number(m) - 1, 1))}
                </option>
              ))}
            </select>
            <select
              name="year"
              aria-label={t('onboarding.year')}
              autoComplete="bday-year"
              required
              defaultValue={year ?? ''}
              className="select select-lg w-full"
            >
              <option value="" disabled>
                {t('onboarding.year')}
              </option>
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </fieldset>
        <p className="mt-4 text-[15px] leading-normal sv-muted">{t('onboarding.note')}</p>

        <div className="mt-auto flex flex-col gap-4 pt-8">
          {error && <FormError>{error}</FormError>}
          <button
            type="submit"
            className="btn btn-primary btn-lg w-full text-lg font-medium"
            disabled={update.isPending}
          >
            {t(update.isPending ? 'onboarding.submitting' : 'onboarding.submit')}
          </button>
        </div>
      </form>
    </main>
  );
}
