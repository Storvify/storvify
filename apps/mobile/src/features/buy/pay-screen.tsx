import { hasStatus, useDeclinePayableBook, usePayableBook } from '@storvify/api-client';
import { BASE_PAGES, formatPrice, pagesPrice, type PayableBook } from '@storvify/shared';
import { StripeProvider } from '@stripe/stripe-react-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ENV } from 'varlock/env';
import { LegalSheet } from '../../components/legal-sheet';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Loading } from '../../components/ui/loading';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { useI18n } from '../../i18n/i18n';
import { usePageGutter } from '../../lib/tablet';
import { BackBar, PayPart, Summary } from './parts';
import { usePayment } from './use-payment';

/**
 * Den voksne betaler for en andens bog (docs/DOMAIN.md, "En voksen betaler").
 * Længden er valgt af den, der spurgte, og indholdet vises aldrig.
 */
export function PayScreen({ id }: { id: string }) {
  const { t } = useI18n();
  // Arket er lukket med et køb, og vi venter på webhooken.
  const [sent, setSent] = useState(false);
  const { data: book, error, isPending, isRefetching, refetch } = usePayableBook(id, { awaitingPayment: sent });
  if (isPending) return <Loading />;
  if (!book) {
    if (hasStatus(error, 403)) return <Message title={t('payer.young')} lead={t('payer.youngLead')} />;
    if (hasStatus(error, 404)) return <Message title={t('payer.unknown')} lead={t('payer.unknownLead')} />;
  }
  if (!book?.basePrice) {
    return (
      <View className="flex-1 bg-base-100">
        <BackBar label={t('nav.toLibrary')} disabled={false} />
        <View className="gap-4 px-4 pt-4">
          <Alert message={t('sample.checkoutError')} />
          <Button label={t('sample.retry')} loading={isRefetching} onPress={() => void refetch()} />
        </View>
      </View>
    );
  }
  if (book.paid) {
    return (
      <Message
        title={t('payer.thanks')}
        lead={book.fromName ? t('payer.thanksLead', { from: book.fromName }) : t('payer.thanksLeadNoName')}
      />
    );
  }
  if (sent || book.paymentPending) return <Message title={t('payer.waiting')} lead={t('payer.waitingLead')} />;
  return (
    <StripeProvider publishableKey={ENV.STRIPE_PUBLISHABLE_KEY} urlScheme="storvify">
      <Form book={book} base={book.basePrice} onPaid={() => setSent(true)} />
    </StripeProvider>
  );
}

function Message({ title, lead }: { title: string; lead: string }) {
  const { t } = useI18n();
  const gutter = usePageGutter(768);
  return (
    <View className="flex-1 bg-base-100">
      <BackBar label={t('nav.toLibrary')} disabled={false} />
      <View accessibilityLiveRegion="polite" className="gap-2 px-4 pt-3" style={gutter}>
        <Text variant="h1" accessibilityRole="header">
          {title}
        </Text>
        <Text>{lead}</Text>
      </View>
    </View>
  );
}

function Form({
  book,
  base,
  onPaid,
}: {
  book: PayableBook;
  base: NonNullable<PayableBook['basePrice']>;
  onPaid: () => void;
}) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const gutter = usePageGutter(768);
  const [terms, setTerms] = useState<'top' | 'withdrawal' | null>(null);
  const { busy, error, pay } = usePayment(book.id, onPaid);
  const decline = useDeclinePayableBook(book.id);
  const money = (amount: number) => formatPrice({ amount, currency: base.currency }, book.locale);
  const due = pagesPrice(base.amount, book.pages);
  return (
    <View className="flex-1 bg-base-100">
      <BackBar label={t('nav.toLibrary')} disabled={busy} />
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-7 px-4 pt-3"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24, ...gutter }}
      >
        <View className="gap-2">
          <Text variant="h1" accessibilityRole="header">
            {book.fromName ? t('payer.from', { from: book.fromName }) : t('payer.fromNoName')}
          </Text>
          <Text>{book.fromName ? t('payer.lead', { from: book.fromName }) : t('payer.leadNoName')}</Text>
        </View>
        <Summary
          title={book.title}
          lines={[
            [t('buy.base', { pages: BASE_PAGES }), money(base.amount)],
            ...(book.pages > BASE_PAGES
              ? [[t('buy.extra', { pages: book.pages - BASE_PAGES }), money(due - base.amount)] as const]
              : []),
          ]}
          due={due}
          money={money}
          onTerms={() => setTerms('top')}
        />
        <View className="gap-3">
          {error ? <ErrorToast message={t(error)} /> : null}
          {decline.isError ? <ErrorToast message={t('invite.acceptError')} /> : null}
          <PayPart
            label={t('buy.pay', { amount: money(due) })}
            charges
            ready
            busy={busy}
            onTerms={() => setTerms('withdrawal')}
            onPay={() => void pay({ pages: book.pages, useCredit: false, due })}
          />
          <Button
            variant="ghost"
            label={t('payer.decline')}
            disabled={busy}
            loading={decline.isPending}
            onPress={() => decline.mutate(undefined, { onSuccess: () => router.back() })}
          />
        </View>
      </ScrollView>
      <LegalSheet
        doc={terms ? 'terms' : null}
        section={terms === 'withdrawal' ? 'withdrawal' : undefined}
        onClose={() => setTerms(null)}
      />
    </View>
  );
}
