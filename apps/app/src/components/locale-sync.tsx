import { useProfile, useUpdateLocale } from '@storvify/api-client';
import { isProfileComplete } from '@storvify/shared';
import { useEffect } from 'react';
import { useI18n } from '../i18n/i18n';

// Når brugeren er logget ind, er profilens sprog sandheden (profiles.locale).
// En ny bruger, der ikke har udfyldt profilen endnu, får det sprog, vedkommende
// valgte før login, gemt i profilen.
export function LocaleSync({ userId }: { userId: string }) {
  const { locale, setLocale } = useI18n();
  const { data: profile } = useProfile(userId);
  const { mutate: updateLocale } = useUpdateLocale(userId);

  useEffect(() => {
    if (!profile || profile.locale === locale) return;
    if (isProfileComplete(profile)) setLocale(profile.locale);
    else updateLocale({ locale });
  }, [profile, locale, setLocale, updateLocale]);

  return null;
}
