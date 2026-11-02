import { useProfile } from '@storvify/api-client';
import { isProfileComplete } from '@storvify/shared';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useI18n } from '../i18n/i18n';
import { useSession } from '../lib/use-session';

// Navn og fødselsdag er påkrævet. Indtil de er udfyldt, kommer brugeren kun til
// /onboarding, uanset hvilken adresse der åbnes.
export function RequireProfile() {
  const session = useSession();
  const location = useLocation();

  if (session === undefined) return null;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <ProfileGate userId={session.user.id} />;
}

function ProfileGate({ userId }: { userId: string }) {
  const { t } = useI18n();
  const { data: profile, isPending, error } = useProfile(userId);

  if (isPending) return null;
  if (error) return <p className="p-6">{t('profile.error')}</p>;
  if (!isProfileComplete(profile)) return <Navigate to="/onboarding" replace />;
  return <Outlet />;
}
