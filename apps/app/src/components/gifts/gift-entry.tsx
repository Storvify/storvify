import { hasStatus, queryKeys, useApiClient, usePublicGift } from '@storvify/api-client';
import { formatGiftCode, type PublicGift } from '@storvify/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useI18n, type Translate } from '../../i18n/i18n';
import { setPendingGift } from '../../lib/pending-gift';
import { ChevronRightIcon, GiftIcon } from '../icons';
import { GiftCodeDialog } from './gift-code-dialog';

// Gavekortet på opret konto og login. Uden en gave er det et lille kort,
// "Har du fået et gavekort?", der åbner modalen til koden. Koden slås op uden
// login, og en gyldig gave huskes (pending-gift), så RequireProfile sender en
// til gaven efter login eller en ny konto. Så bliver kortet til gaven på samme
// plads (designet Indløs 4), som når man kommer fra mailen.
// Et lyst kort med tynd kant, så det ikke ligner Google- og Apple-knapperne,
// der er sandfarvede piller lige under.
const surface = 'mt-5 flex w-full items-center gap-3 rounded-xl border border-base-300 bg-base-100 px-4 py-3';

function stateError(state: PublicGift['state'], t: Translate): string | null {
  if (state === 'redeemed') return t('giftRedeem.taken');
  if (state === 'cancelled') return t('giftRedeem.cancelled');
  if (state === 'expired') return t('giftRedeem.expired');
  return null;
}

function lookupError(error: unknown, t: Translate): string {
  if (hasStatus(error, 429)) return t('giftRedeem.tooMany');
  if (hasStatus(error, 404)) return t('giftRedeem.unknown');
  return t('giftRedeem.error');
}

export function GiftEntry({ code, onCode }: { code: string | null; onCode: (code: string) => void }) {
  const { t } = useI18n();
  const gift = usePublicGift(code);
  const api = useApiClient();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [lookup, setLookup] = useState({ pending: false, error: null as string | null });

  // Samme forespørgsel som gaven nedenfor, så den ikke hentes igen.
  async function check(candidate: string) {
    if (lookup.pending) return;
    setLookup({ pending: true, error: null });
    try {
      const found = await queryClient.fetchQuery({
        queryKey: queryKeys.gifts.public(candidate),
        queryFn: () => api.gifts.publicPreview(candidate),
        retry: false,
      });
      const error = stateError(found.state, t);
      setLookup({ pending: false, error });
      if (error) return;
      setPendingGift(candidate);
      onCode(candidate);
      setOpen(false);
    } catch (error) {
      setLookup({ pending: false, error: lookupError(error, t) });
    }
  }

  if (code) {
    if (!gift.data) return null;
    return (
      <div className={surface}>
        <GiftIcon className="size-6 shrink-0 text-primary" />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-bold">{t('giftRedeem.signupGift', { from: gift.data.fromName })}</span>
          <span className="sv-muted font-mono text-15 tracking-[0.14em]">{formatGiftCode(code)}</span>
        </div>
        {gift.data.state === 'open' && (
          <span className="rounded-full bg-confirm px-3 py-0.5 text-13 font-medium text-confirm-content">{t('giftRedeem.valid')}</span>
        )}
      </div>
    );
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${surface} cursor-pointer text-left transition-colors hover:bg-base-200`}>
        <GiftIcon className="size-6 shrink-0 text-primary" />
        <span className="flex-1 font-bold">{t('giftRedeem.entryPrompt')}</span>
        <span className="inline-flex items-center gap-0.5 font-bold">
          {t('gifts.redeemShort')}
          <ChevronRightIcon className="size-4" />
        </span>
      </button>
      {open && (
        <GiftCodeDialog
          onClose={() => {
            setOpen(false);
            setLookup({ pending: false, error: null });
          }}
          onCode={(candidate) => void check(candidate)}
          pending={lookup.pending}
          error={lookup.error}
        />
      )}
    </>
  );
}
