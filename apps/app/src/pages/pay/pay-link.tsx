import { hasStatus, useOpenPayerLink, useProfile } from '@storvify/api-client';
import { isProfileComplete, PayerTokenSchema } from '@storvify/shared';
import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { CardIcon } from '../../components/icons';
import { PublicNotice, PublicPage } from '../../components/ui/public-page';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n } from '../../i18n/i18n';
import { bookPath, payLinkPath } from '../../lib/paths';
import { setPendingPayer } from '../../lib/pending-payer';
import { useSession } from '../../lib/use-session';

// Linket i mailen til en voksen, der er bedt om at betale for en bog
// (docs/DOMAIN.md, "En voksen betaler"). Uden login eller profil huskes det, så
// man kommer tilbage hertil (RequireProfile). Ellers åbnes det, og man sendes
// til betalingen.
export function PayLink() {
  const { t } = useI18n();
  const session = useSession();
  const parsed = PayerTokenSchema.safeParse(useParams().token);
  if (session === undefined) return <LoadingScreen />;
  if (!parsed.success) {
    return <PublicNotice icon={CardIcon} title={t('payer.unknown')} lead={t('payer.unknownLead')} signedIn={!!session} />;
  }
  if (!session) return <SignedOut token={parsed.data} />;
  return <SignedIn token={parsed.data} userId={session.user.id} />;
}

function SignedOut({ token }: { token: string }) {
  const { t } = useI18n();
  useEffect(() => setPendingPayer(token), [token]);
  return (
    <PublicPage signedIn={false} about>
      <CardIcon className="size-10 text-primary" />
      <div className="flex flex-col gap-2">
        <h1 className="sv-display text-34 leading-tight sm:text-5xl">{t('payer.signedOutTitle')}</h1>
        <p className="sv-muted text-19">{t('payer.signedOutLead')}</p>
      </div>
      <div className="flex flex-col gap-3">
        <Link to="/signup" className="btn btn-primary h-14 rounded-full text-17 font-bold">
          {t('invite.signUp')}
        </Link>
        <p className="text-center text-base">
          {t('giftRedeem.haveAccount')}{' '}
          <Link to="/login" state={{ from: payLinkPath(token) }} className="link font-bold">
            {t('giftRedeem.signIn')}
          </Link>
        </p>
      </div>
    </PublicPage>
  );
}

function SignedIn({ token, userId }: { token: string; userId: string }) {
  const { data: profile, isPending } = useProfile(userId);
  const complete = !!profile && isProfileComplete(profile);
  // Først når der er en profil, kan linket åbnes; alderen står på den.
  useEffect(() => setPendingPayer(complete ? null : token), [complete, token]);
  if (isPending) return <LoadingScreen />;
  // /welcome, eller fejlen, hvis profilen ikke kunne hentes (RequireProfile).
  if (!complete) return <Navigate to="/welcome" replace />;
  return <Open token={token} />;
}

function Open({ token }: { token: string }) {
  const { t } = useI18n();
  const { mutate, data, error } = useOpenPayerLink();
  useEffect(() => mutate(token), [mutate, token]);
  if (data) return <Navigate to={bookPath(data.id, 'pay')} replace />;
  if (!error) return <LoadingScreen />;
  const [title, lead] = hasStatus(error, 403)
    ? [t('payer.young'), t('payer.youngLead')]
    : hasStatus(error, 404)
      ? [t('payer.unknown'), t('payer.unknownLead')]
      : hasStatus(error, 409)
        ? [t('payer.own'), t('payer.ownLead')]
        : hasStatus(error, 410)
          ? [t('payer.used'), t('payer.usedLead')]
          : [t('invite.error')];
  return <PublicNotice icon={CardIcon} title={title!} lead={lead} signedIn />;
}
