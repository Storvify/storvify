import { useBook, useBookSample, usePayerRequest, useProfile } from '@storvify/api-client';
import { BASE_PAGES, bookPath, isAdult, formatPrice, PAGE_STEP, pagesPrice, type BookSample } from '@storvify/shared';
import { StripeProvider } from '@stripe/stripe-react-native';
import { Redirect, type Href } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ENV } from 'varlock/env';
import { LegalSheet } from '../../components/legal-sheet';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Loading } from '../../components/ui/loading';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { useI18n } from '../../i18n/i18n';
import { useSession } from '../../lib/session';
import { useTheme } from '../../lib/theme';
import { AskPayer } from './ask-payer';
import { BackBar, PayPart, Summary } from './parts';
import { usePayment } from './use-payment';
import { usePageGutter } from '../../lib/tablet';

/**
 * Købet i mobilappen (webbens pages/book/buy.tsx på mobilbredde): længden,
 * gavekortet, prisen og "Betal", som åbner Stripes ark. Teksten om
 * fortrydelsesretten står lige over "Betal"; at betale er samtykket
 * (docs/DOMAIN.md). Begge ruller med, så stor tekst ikke fylder skærmen.
 */
export function BuyScreen({ id }: { id: string }) {
  const { data: book, isPending } = useBook(id);
  const sample = useBookSample(id);
  if (isPending || sample.isPending) return <Loading />;
  if (!book) return <Redirect href="/" />;
  // Betalt eller undervejs: smagsprøven ved, hvor brugeren skal hen.
  if (!sample.data || sample.data.paid || sample.data.paymentPending) {
    return <Redirect href={bookPath(id, 'sample') as Href} />;
  }
  if (!sample.data.basePrice) return <PriceMissing id={id} />;
  return (
    <StripeProvider publishableKey={ENV.STRIPE_PUBLISHABLE_KEY} urlScheme="storvify">
      <Form id={id} title={book.title} locale={book.locale} sample={sample.data} base={sample.data.basePrice} />
    </StripeProvider>
  );
}

// Prisen kommer fra Stripe. Uden den er der intet at betale.
function PriceMissing({ id }: { id: string }) {
  const { t } = useI18n();
  const { refetch, isRefetching } = useBookSample(id);
  return (
    <View className="flex-1 bg-base-100">
      <BackBar label={t('buy.back')} disabled={false} />
      <View className="gap-4 px-4 pt-4">
        <Alert message={t('sample.checkoutError')} />
        <Button label={t('sample.retry')} loading={isRefetching} onPress={() => void refetch()} />
      </View>
    </View>
  );
}

function Form({
  id,
  title,
  locale,
  sample,
  base,
}: {
  id: string;
  title: string;
  locale: string;
  sample: BookSample;
  base: NonNullable<BookSample['basePrice']>;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const gutter = usePageGutter(768);
  const recommended = Math.max(sample.pages, sample.recommendedPages);
  const options: number[] = [];
  for (let pages = sample.pages; pages <= recommended; pages += PAGE_STEP) options.push(pages);
  const [chosen, setPages] = useState(recommended);
  const [useCredit, setUseCredit] = useState(false);
  const [terms, setTerms] = useState<'top' | 'withdrawal' | null>(null);
  const { busy, error, pay } = usePayment(id);
  // Apple kræver en forældrespærring, hvis yngre får betalingen tilbudt, så de
  // kan kun bruge et gavekort (docs/DOMAIN.md, "Køb i mobilappen").
  const profile = useProfile(useSession().session?.user.id ?? '').data;
  const minor = profile !== undefined && !isAdult(profile.birthDate);
  const young = Platform.OS === 'ios' && minor;
  // Er en voksen spurgt, er der ingen betaling her, så de to ikke lukker
  // hinandens køb (docs/DOMAIN.md, "En voksen betaler").
  const payer = usePayerRequest(id, { enabled: minor });
  const asked = payer.data?.request?.declined === false ? payer.data.request : null;
  const pages = asked?.pages ?? chosen;

  const money = (amount: number) => formatPrice({ amount, currency: base.currency }, locale);
  const total = pagesPrice(base.amount, pages);
  const covered = useCredit && !asked ? Math.min(sample.credit, total) : 0;
  const due = total - covered;
  const giftNote = !useCredit
    ? t('buy.giftOff')
    : due > 0
      ? t('buy.partial')
      : sample.credit > total
        ? `${t('buy.giftCovers')} ${t('buy.giftLeft', { amount: money(sample.credit - total) })}`
        : t('buy.giftCovers');

  return (
    <View className="flex-1 bg-base-100">
      <BackBar label={t('buy.back')} disabled={busy} />
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-7 px-4 pt-3"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24, ...gutter }}
      >
        <Text variant="h1" accessibilityRole="header">
          {t('buy.eyebrow')}
        </Text>

        {options.length > 1 && !asked ? (
          <View className="gap-3">
            <Text accessibilityRole="header" className="font-sans-bold">
              {t('buy.lengthTitle')}
            </Text>
            <Text muted>{t('buy.lengthLead', { pages: recommended })}</Text>
            <View accessibilityRole="radiogroup" className="gap-2">
              {options.map((option) => {
                const on = option === pages;
                const color = on ? 'text-primary-content' : 'text-base-content';
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on, disabled: busy }}
                    disabled={busy}
                    onPress={() => setPages(option)}
                    className={`min-h-14 flex-row items-center gap-2.5 rounded-box px-4 active:opacity-80 ${on ? 'bg-primary' : 'bg-base-200'}`}
                  >
                    <Text className={`font-sans-bold ${color}`}>{t('buy.pages', { pages: option })}</Text>
                    {option === recommended ? (
                      <View className="rounded-full bg-accent px-2.5 py-0.5">
                        <Text variant="bodySm" className="font-sans-bold text-accent-content">
                          {t('buy.recommended')}
                        </Text>
                      </View>
                    ) : null}
                    <Text className={`ml-auto ${color}`}>{money(pagesPrice(base.amount, option))}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text variant="bodySm" muted>
              {t('buy.lengthNote')}
            </Text>
          </View>
        ) : null}

        {sample.credit > 0 && !asked ? (
          <View className="flex-row items-center gap-4 rounded-box bg-base-200 p-5">
            <View className="flex-1 gap-1">
              <Text className="font-sans-bold">{t('buy.giftHave', { amount: money(sample.credit) })}</Text>
              <Text variant="bodySm" muted>
                {giftNote}
              </Text>
            </View>
            <Switch
              accessibilityLabel={t('buy.giftUse')}
              value={useCredit}
              disabled={busy}
              onValueChange={setUseCredit}
              trackColor={{ false: colors.base300, true: colors.primary }}
              ios_backgroundColor={colors.base300}
              thumbColor={useCredit ? colors.primaryContent : colors.baseContent}
            />
          </View>
        ) : null}

        <Summary
          title={title}
          lines={[
            [t('buy.base', { pages: BASE_PAGES }), money(base.amount)],
            ...(pages > BASE_PAGES
              ? [[t('buy.extra', { pages: pages - BASE_PAGES }), money(total - base.amount)] as const]
              : []),
            ...(covered > 0 ? [[t('buy.gift'), `−${money(covered)}`] as const] : []),
          ]}
          due={due}
          money={money}
          onTerms={() => setTerms('top')}
        />

        <View className="gap-3">
          {error ? <ErrorToast message={t(error)} /> : null}
          {asked ? null : due > 0 && young ? (
            <View className="gap-1 rounded-box bg-base-200 p-5">
              <Text className="font-sans-bold">{t('mobile.buy.young')}</Text>
              <Text>{t('mobile.buy.youngGift')}</Text>
            </View>
          ) : (
            <PayPart
              label={due > 0 ? t('buy.pay', { amount: money(due) }) : t('buy.useGift')}
              charges={due > 0}
              ready={profile !== undefined && !(minor && payer.isPending)}
              busy={busy}
              onTerms={() => setTerms('withdrawal')}
              onPay={() => void pay({ pages, useCredit, due })}
            />
          )}
          {minor ? <AskPayer id={id} pages={pages} /> : null}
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
