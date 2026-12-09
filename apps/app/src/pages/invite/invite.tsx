import { hasStatus, useAcceptInvite, useInvite } from '@storvify/api-client';
import { InviteTokenSchema, type InvitePreview } from '@storvify/shared';
import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { BookOpenIcon } from '../../components/icons';
import { FormError } from '../../components/ui/form-error';
import { LoadingScreen } from '../../components/ui/splash-screen';
import { useI18n } from '../../i18n/i18n';
import { setPendingInvite } from '../../lib/pending-invite';
import { useSession } from '../../lib/use-session';
import { PublicNotice, PublicPage, type PublicNoticeProps } from '../../components/ui/public-page';
import { bookPath, invitePath } from '../../lib/paths';

// Invitationen til at læse en bog (docs/DOMAIN.md, "Adgang til en bog"). Mailen
// og delelinket lander her. Uden login gemmes tokenet, så en ny bruger kommer
// tilbage efter konto og profil (RequireProfile). Med login siger man ja og
// får bogen i sit bibliotek.
export function Invite() {
  const { t } = useI18n();
  const session = useSession();
  const parsed = InviteTokenSchema.safeParse(useParams().token);

  if (!parsed.success) return <Notice title={t('invite.unknown')} signedIn={!!session} />;
  if (session === undefined) return <LoadingScreen />;
  if (!session) return <SignedOut token={parsed.data} />;
  return <SignedIn token={parsed.data} />;
}

function Notice(props: Omit<PublicNoticeProps, 'icon'>) {
  return <PublicNotice icon={BookOpenIcon} {...props} />;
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

function SignedIn({ token }: { token: string }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const invite = useInvite(token);
  const accept = useAcceptInvite(token);
  // Siden er set, så RequireProfile skal ikke sende brugeren hertil igen.
  useEffect(() => setPendingInvite(null), []);

  if (invite.isPending) return <PublicPage signedIn>{null}</PublicPage>;
  if (invite.isError) {
    const unknown = hasStatus(invite.error, 404);
    return <Notice title={t(unknown ? 'invite.unknown' : 'invite.error')} signedIn />;
  }
  const data = invite.data;
  if (data.state === 'closed') return <Notice title={t('invite.closed')} lead={t('invite.closedLead')} signedIn />;
  if (data.state === 'used') return <Notice title={t('invite.used')} lead={t('invite.closedLead')} signedIn />;
  if (data.state === 'own') return <Notice title={t('invite.own')} lead={t('invite.ownLead')} signedIn />;
  if (data.state === 'yours' || accept.isSuccess) return <Yours invite={data} />;

  return (
    <PublicPage signedIn>
      <BookOpenIcon className="size-10 text-primary" />
      <div className="flex flex-col gap-2">
        <span className="text-13 font-bold tracking-[0.08em] text-secondary uppercase">{t('invite.kicker')}</span>
        <h1 className="sv-display text-34 leading-tight sm:text-5xl">{data.title}</h1>
        <p className="sv-muted text-19">
          {data.fromName ? t('invite.lead', { from: data.fromName }) : t('invite.leadNoName')}
        </p>
      </div>
      <div className="flex flex-col gap-3">
        {accept.isError && <FormError>{t('invite.acceptError')}</FormError>}
        <button
          type="button"
          disabled={accept.isPending}
          onClick={() =>
            accept.mutate(undefined, {
              onSuccess: ({ bookId }) => {
                if (data.ready) navigate(bookPath(bookId, 'read'));
              },
            })
          }
          className="btn btn-primary h-14 rounded-full text-17 font-bold"
        >
          {accept.isPending && <span className="loading loading-spinner loading-sm" />}
          {t('invite.accept')}
        </button>
      </div>
    </PublicPage>
  );
}

/** Adgangen er givet. En bog, der ikke er færdig, dukker op i biblioteket senere. */
function Yours({ invite }: { invite: InvitePreview }) {
  const { t } = useI18n();
  if (!invite.ready) return <Notice title={t('invite.notReady')} lead={t('invite.notReadyLead')} signedIn />;
  return (
    <PublicPage signedIn>
      <BookOpenIcon className="size-10 text-primary" />
      <h1 className="sv-display text-34 leading-tight sm:text-5xl">{invite.title}</h1>
      <Link to={bookPath(invite.bookId, 'read')} className="btn btn-primary h-14 rounded-full text-17 font-bold">
        {t('invite.open')}
      </Link>
    </PublicPage>
  );
}
