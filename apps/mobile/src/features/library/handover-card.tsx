import { useAnswerHandover, useHandoverOffers } from '@storvify/api-client';
import type { HandoverOffer } from '@storvify/shared';
import { useState } from 'react';
import { View } from 'react-native';
import { Cover } from '../../components/book/book-cover';
import { Button } from '../../components/ui/button';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { useI18n } from '../../i18n/i18n';

/**
 * Bøger, en i familien vil give videre, fordi kontoen slettes (docs/DOMAIN.md,
 * "Giv bogen videre"). Står øverst på forsiden, til der er svaret.
 */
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
  return (
    <View className="gap-5 rounded-box bg-base-200 p-5 md:p-[32px]">
      <View className="flex-row items-center gap-4">
        <Cover cover={offer.coverColor} width={72} />
        <Text variant="h3" accessibilityRole="header" className="flex-1 font-sans-bold text-[22px] leading-[28px]">
          {offer.fromName
            ? t('handover.offer', { name: offer.fromName, title: offer.title })
            : t('handover.offerNoName', { title: offer.title })}
        </Text>
      </View>
      <Text accessibilityLiveRegion="polite">{t(declining ? 'handover.declineConfirm' : 'handover.offerLead', { date })}</Text>
      {answer.isError ? <ErrorToast message={t('handover.error')} /> : null}
      <View className="gap-2">
        {declining ? (
          <>
            <Button label={t('handover.back')} disabled={answer.isPending} onPress={() => setDeclining(false)} />
            <Button variant="ghost" label={t('handover.declineSure')} disabled={answer.isPending} onPress={() => send(false)} />
          </>
        ) : (
          <>
            <Button label={t('handover.accept')} loading={answer.isPending} onPress={() => send(true)} />
            <Button variant="ghost" label={t('handover.decline')} disabled={answer.isPending} onPress={() => setDeclining(true)} />
          </>
        )}
      </View>
    </View>
  );
}
