import { ApiError, useGiftPreview, useRedeemGift } from '@storvify/api-client';
import { GiftCodeSchema } from '@storvify/shared';
import { useEffect, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AuthShell } from '../../components/auth/auth-shell';
import { FormError } from '../../components/ui/form-error';
import { GiftIcon } from '../../components/icons';
import { useI18n } from '../../i18n/i18n';
import { setPendingGift } from '../../lib/pending-gift';
import { useSession } from '../../lib/use-session';

// Indløsning af et gavebevis (docs/DOMAIN.md, "Gavekort"). Linket i mailen og
// storvify.dk/g/{kode} lander her. Uden login gemmes koden, så en ny bruger
// kommer tilbage hertil efter konto og profil (RequireProfile). Indløst gør
// den modtagerens næste nye bog betalt.
export function GiftRedeem() {
  const { t } = useI18n();
  const session = useSession();
  const parsed = GiftCodeSchema.safeParse(useParams().code);

  if (!parsed.success) return <GiftShell title={t('giftRedeem.invalid')} />;
  if (session === undefined) return null;
  if (!session) return <SignedOut code={parsed.data} />;
  return <SignedIn code={parsed.data} />;
}

function GiftShell({ title, lead, children }: { title: string; lead?: string; children?: ReactNode }) {
  return (
    <AuthShell
      intro={
        <>
          <GiftIcon className="size-10 text-primary" />
          <h1 className="sv-display mt-4 text-[34px] leading-tight sm:text-5xl">{title}</h1>
          {lead && <p className="mt-3 text-lg sv-muted lg:text-xl">{lead}</p>}
        </>
      }
    >
      <div className="flex flex-col gap-4">{children}</div>
    </AuthShell>
  );
}

function SignedOut({ code }: { code: string }) {
  const { t } = useI18n();
  useEffect(() => setPendingGift(code), [code]);
  return (
    <GiftShell title={t('giftRedeem.title')} lead={t('giftRedeem.signInLead')}>
      <Link to="/signup" className="btn btn-primary btn-lg w-full text-lg font-bold">
        {t('giftRedeem.signUp')}
      </Link>
      <Link to="/login" state={{ from: `/gift/${code}` }} className="btn btn-outline btn-lg w-full text-lg">
        {t('giftRedeem.signIn')}
      </Link>
    </GiftShell>
  );
}

function SignedIn({ code }: { code: string }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const preview = useGiftPreview(code);
  const redeem = useRedeemGift(code);
  // Siden er set, så RequireProfile skal ikke sende brugeren hertil igen.
  useEffect(() => setPendingGift(null), []);

  if (preview.isPending) return <GiftShell title={t('giftRedeem.title')} />;
  if (preview.isError) {
    const tooMany = preview.error instanceof ApiError && preview.error.status === 429;
    return <GiftShell title={t(tooMany ? 'giftRedeem.tooMany' : 'giftRedeem.unknown')} />;
  }

  const gift = preview.data;
  if (gift.redeemed === 'byOther') return <GiftShell title={t('giftRedeem.taken')} />;
  if (gift.redeemed === 'byYou') {
    return (
      <GiftShell title={t('giftRedeem.done')} lead={t('giftRedeem.doneLead')}>
        <Link to="/" className="btn btn-primary btn-lg w-full text-lg font-bold">
          {t('nav.toLibrary')}
        </Link>
      </GiftShell>
    );
  }

  return (
    <GiftShell
      title={t('giftRedeem.fromTitle', { from: gift.fromName })}
      lead={t('giftRedeem.lead', { recipient: gift.recipientName })}
    >
      {gift.message && (
        <blockquote className="whitespace-pre-line rounded-box bg-base-200 px-5 py-4 text-17 italic">
          {gift.message}
        </blockquote>
      )}
      {redeem.isError && <FormError>{t('giftRedeem.error')}</FormError>}
      <button
        type="button"
        disabled={redeem.isPending}
        onClick={() => redeem.mutate(undefined, { onSuccess: () => navigate('/books/create') })}
        className="btn btn-primary btn-lg w-full text-lg font-bold"
      >
        {redeem.isPending && <span className="loading loading-spinner loading-sm" />}
        {t('giftRedeem.redeem')}
      </button>
    </GiftShell>
  );
}
