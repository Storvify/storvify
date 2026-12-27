import { useAnswerHandover, useHandoverOffers } from '@storvify/api-client';
import type { HandoverOffer } from '@storvify/shared';
import { useState } from 'react';
import { useI18n } from '../../i18n/i18n';
import { CoverBook } from '../book/book-cover';
import { FormError } from '../ui/form-error';

// Bøger, en i familien vil give videre, fordi kontoen slettes (docs/DOMAIN.md,
// "Giv bogen videre"). Står øverst i biblioteket, til der er svaret.
export function HandoverOffers({ userId }: { userId: string }) {
  const { data: offers } = useHandoverOffers(userId);
  return offers?.map((offer) => <HandoverCard key={offer.bookId} userId={userId} offer={offer} />);
}

function HandoverCard({ userId, offer }: { userId: string; offer: HandoverOffer }) {
  const { t, locale } = useI18n();
  const answer = useAnswerHandover(userId);
  // Et nej kan ikke laves om, så der spørges en ekstra gang.
  const [declining, setDeclining] = useState(false);
  const date = new Date(offer.answerBefore).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  const send = (accept: boolean) => answer.mutate({ bookId: offer.bookId, accept });
  const button = 'btn h-auto min-h-[52px] px-6 text-17';
  return (
    <section
      aria-labelledby={`handover-${offer.bookId}`}
      className="flex flex-col gap-5 rounded-box bg-base-200 p-5 sm:flex-row sm:items-center sm:gap-8 md:px-10 md:py-8"
    >
      <div className="shrink-0 [zoom:0.6]">
        <CoverBook title={offer.title} cover={offer.coverColor} />
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <div aria-live="polite" className="flex flex-col gap-1.5">
          <h2 id={`handover-${offer.bookId}`} className="text-22 font-bold leading-tight [overflow-wrap:anywhere] md:text-28">
            {offer.fromName
              ? t('handover.offer', { name: offer.fromName, title: offer.title })
              : t('handover.offerNoName', { title: offer.title })}
          </h2>
          <p className="max-w-[56ch]">{t(declining ? 'handover.declineConfirm' : 'handover.offerLead', { date })}</p>
        </div>
        {answer.isError && <FormError>{t('handover.error')}</FormError>}
        <div className="flex flex-col gap-2 sm:flex-row">
          {declining ? (
            <>
              <button type="button" disabled={answer.isPending} onClick={() => setDeclining(false)} className={`${button} btn-primary font-bold`}>
                {t('handover.back')}
              </button>
              <button type="button" disabled={answer.isPending} onClick={() => send(false)} className={`${button} btn-ghost`}>
                {t('handover.declineSure')}
              </button>
            </>
          ) : (
            <>
              <button type="button" disabled={answer.isPending} onClick={() => send(true)} className={`${button} btn-primary font-bold`}>
                {t('handover.accept')}
              </button>
              <button type="button" disabled={answer.isPending} onClick={() => setDeclining(true)} className={`${button} btn-ghost`}>
                {t('handover.decline')}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
