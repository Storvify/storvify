import { InviteTokenSchema } from '@storvify/shared';
import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { BookOpenIcon } from '../../components/icons';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n } from '../../i18n/i18n';
import { setPendingInvite } from '../../lib/pending-invite';
import { useSession } from '../../lib/use-session';
import { PublicNotice, PublicPage } from '../../components/ui/public-page';
import { invitePath } from '../../lib/paths';

// Invitationen til at læse en bog (docs/DOMAIN.md, "Adgang til en bog"). Mailen
// og delelinket lander her. Uden login gemmes tokenet, så en ny bruger kommer
// til den efter konto og profil (RequireProfile). Med login åbner invitationen i
// en modal på biblioteket (InviteDialog), så her er kun siden for dem uden login.
export function Invite() {
  const { t } = useI18n();
  const session = useSession();
  const parsed = InviteTokenSchema.safeParse(useParams().token);

  if (!parsed.success) return <PublicNotice icon={BookOpenIcon} title={t('invite.unknown')} signedIn={!!session} />;
  if (session === undefined) return <LoadingScreen />;
  if (!session) return <SignedOut token={parsed.data} />;
  return <ToLibrary token={parsed.data} />;
}

function ToLibrary({ token }: { token: string }) {
  // Er profilen ikke udfyldt, husker enheden invitationen, til den er.
  useEffect(() => setPendingInvite(token), [token]);
  return <Navigate to="/" replace state={{ invite: token }} />;
}

function SignedOut({ token }: { token: string }) {
  const { t } = useI18n();
  useEffect(() => setPendingInvite(token), [token]);
  return (
    <PublicPage signedIn={false}>
      <BookOpenIcon className="size-10 text-primary" />
      <div className="flex flex-col gap-2">
        <h1 className="sv-display text-34 leading-tight sm:text-5xl">{t('invite.title')}</h1>
        <p className="sv-muted text-19">{t('invite.signedOutLead')}</p>
      </div>
      <div className="flex flex-col gap-3">
        <Link to="/signup" className="btn btn-primary h-14 rounded-full text-17 font-bold">
          {t('invite.signUp')}
        </Link>
        <p className="text-center text-base">
          {t('giftRedeem.haveAccount')}{' '}
          <Link to="/login" state={{ from: invitePath(token) }} className="link font-bold">
            {t('giftRedeem.signIn')}
          </Link>
        </p>
      </div>
    </PublicPage>
  );
}
