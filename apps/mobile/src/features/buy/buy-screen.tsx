import { useBook, useBookSample } from '@storvify/api-client';
import { BASE_PAGES, bookPath, formatPrice, PAGE_STEP, pagesPrice, type BookSample } from '@storvify/shared';
import { StripeProvider } from '@stripe/stripe-react-native';
import { Redirect, router, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ENV } from 'varlock/env';
import { Icon } from '../../components/icons';
import { LegalSheet } from '../../components/legal-sheet';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Loading } from '../../components/ui/loading';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { canBuy } from './store';
import { usePayment } from './use-payment';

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
      <BackBar disabled={false} />
      <View className="gap-4 px-4 pt-4">
        <Alert message={t('sample.checkoutError')} />
        <Button label={t('sample.retry')} loading={isRefetching} onPress={() => void refetch()} />
      </View>
    </View>
  );
}

function BackBar({ disabled }: { disabled: boolean }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top }} className="flex-row px-2 pb-1">
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={() => router.back()}
        className="min-h-12 shrink flex-row items-center gap-1 rounded-field pl-2 pr-4 active:bg-base-200"
      >
        <Icon name="chevronLeft" size={24} />
        <Text className="shrink font-sans-medium">{t('buy.back')}</Text>
      </Pressable>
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
  const recommended = Math.max(sample.pages, sample.recommendedPages);
  const options: number[] = [];
  for (let pages = sample.pages; pages <= recommended; pages += PAGE_STEP) options.push(pages);
  const [pages, setPages] = useState(recommended);
  const [useCredit, setUseCredit] = useState(false);
  const [terms, setTerms] = useState<'top' | 'withdrawal' | null>(null);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const { busy, error, pay } = usePayment(id);
  useEffect(() => {
    void canBuy().then(setAllowed, () => setAllowed(false));
  }, []);

  const money = (amount: number) => formatPrice({ amount, currency: base.currency }, locale);
  const total = pagesPrice(base.amount, pages);
  const covered = useCredit ? Math.min(sample.credit, total) : 0;
  const due = total - covered;
  // Gavekortet kan altid betale det hele; kun penge kræver butikkens ja.
  const blocked = due > 0 && allowed === false;
  const giftNote = !useCredit
    ? t('buy.giftOff')
    : due > 0
      ? t('buy.partial')
      : sample.credit > total
        ? `${t('buy.giftCovers')} ${t('buy.giftLeft', { amount: money(sample.credit - total) })}`
        : t('buy.giftCovers');

  return (
    <View className="flex-1 bg-base-100">
      <BackBar disabled={busy} />
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-7 px-4 pt-3"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <Text variant="h1" accessibilityRole="header">
          {t('buy.eyebrow')}
        </Text>

        {options.length > 1 ? (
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

        {sample.credit > 0 ? (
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

        <View className="gap-3 rounded-box border border-base-300 bg-base-200 p-5">
          <Text className="font-sans-bold">{title}</Text>
          <Line label={t('buy.base', { pages: BASE_PAGES })}>{money(base.amount)}</Line>
          {pages > BASE_PAGES ? (
            <Line label={t('buy.extra', { pages: pages - BASE_PAGES })}>{money(total - base.amount)}</Line>
          ) : null}
          {covered > 0 ? <Line label={t('buy.gift')}>{`−${money(covered)}`}</Line> : null}
          <View className="h-px bg-base-300" />
          <Line label={t('buy.due')} strong>
            {money(due)}
          </Line>
          <Text variant="bodySm" muted>
            {due > 0 ? t('buy.vatAmount', { vat: money(Math.round(due / 5)) }) : t('buy.vat')}
          </Text>
          <Text variant="bodySm" muted>
            {t('buy.termsBefore')}{' '}
            <Text variant="bodySm" accessibilityRole="link" className="underline" onPress={() => setTerms('top')}>
              {t('buy.termsLink')}
            </Text>
            {t('buy.termsAfter')}
          </Text>
        </View>

        <View className="gap-3">
          {error ? <Alert message={t(error)} /> : null}
          {blocked ? (
            <Alert message={t(Platform.OS === 'ios' ? 'mobile.buy.update' : 'mobile.buy.unavailable')} />
          ) : (
            <>
              <Text variant="bodySm" muted>
                {t('buy.waiver')}
              </Text>
              <Pressable
                accessibilityRole="link"
                onPress={() => setTerms('withdrawal')}
                className="min-h-11 justify-center self-start"
              >
                <Text variant="bodySm" className="underline">
                  {t('buy.waiverLink')}
                </Text>
              </Pressable>
              <Button
                label={due > 0 ? t('buy.pay', { amount: money(due) }) : t('buy.useGift')}
                loading={busy || (due > 0 && allowed === null)}
                onPress={() => void pay({ pages, useCredit, due })}
                className="min-h-14"
              />
            </>
          )}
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

function Line({ label, strong = false, children }: { label: string; strong?: boolean; children: ReactNode }) {
  const weight = strong ? 'font-sans-bold' : '';
  return (
    <View className="flex-row justify-between gap-3">
      <Text className={`flex-1 ${weight}`}>{label}</Text>
      <Text className={weight}>{children}</Text>
    </View>
  );
}
