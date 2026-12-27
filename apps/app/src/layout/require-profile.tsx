import { ApiError, useProfile } from '@storvify/api-client';
import { isProfileComplete } from '@storvify/shared';
import type { Session } from '@supabase/supabase-js';
import { Navigate, Outlet, useLocation } from 'react-router';
import { ClosedAccount } from '../components/account/closed-account';
import { LoadingScreen } from '../components/ui/splash-screen';
import { useI18n } from '../i18n/i18n';
import { getPendingGift } from '../lib/pending-gift';
import { getPendingInvite } from '../lib/pending-invite';
import { getPendingPayer } from '../lib/pending-payer';
import { useSession } from '../lib/use-session';
import { giftRedeemPath, payLinkPath } from '../lib/paths';

// Navn og fødselsdag er påkrævet. Indtil de er udfyldt, kommer brugeren kun til
// /welcome, uanset hvilken adresse der åbnes.
export function RequireProfile() {
  const session = useSession();
  const location = useLocation();

  if (session === undefined) return <LoadingScreen />;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <ProfileGate session={session} />;
}

function ProfileGate({ session }: { session: Session }) {
  const { t } = useI18n();
  const location = useLocation();
  const { data: profile, isPending, error, refetch, isFetching } = useProfile(session.user.id);

  if (isPending) return <LoadingScreen />;
  // Uden et svar fra api'en (ApiError) er det forbindelsen, der fejler.
  if (error) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-5 text-center">
        <p className="max-w-md text-lg">
          {t(error instanceof ApiError ? 'profile.errorServer' : 'profile.errorOffline')}
        </p>
        <button
          type="button"
          className="btn btn-primary btn-lg text-lg font-medium"
          disabled={isFetching}
          onClick={() => void refetch()}
        >
          {isFetching && <span className="loading loading-spinner loading-sm" />}
          {t('profile.retry')}
        </button>
      </main>
    );
  }
  // En lukket konto kan kun genåbnes eller logges ud.
  if (profile.closedAt) return <ClosedAccount userId={session.user.id} closedAt={profile.closedAt} />;
  if (!isProfileComplete(profile)) return <Navigate to="/welcome" replace />;
  // En ny bruger, der kom fra et gavebevis, skal tilbage og indløse det.
  const pendingGift = getPendingGift();
  if (pendingGift) return <Navigate to={giftRedeemPath(pendingGift)} replace />;
  // Og en, der er bedt om at betale for en bog.
  const pendingPayer = getPendingPayer();
  if (pendingPayer) return <Navigate to={payLinkPath(pendingPayer)} replace />;
  // Og en, der kom fra en invitation til en bog, skal se den i biblioteket.
  const pendingInvite = getPendingInvite();
  if (pendingInvite && (location.state as { invite?: string } | null)?.invite !== pendingInvite) {
    return <Navigate to="/" replace state={{ invite: pendingInvite }} />;
  }
  // Siderne uden layout (bogens flow) får sessionen som siderne i AppLayout.
  return <Outlet context={session} />;
}
