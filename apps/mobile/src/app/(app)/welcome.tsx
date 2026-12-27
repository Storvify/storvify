import { useProfile, useUpdateProfile } from '@storvify/api-client';
import { providerFirstName, UpdateProfileSchema } from '@storvify/shared';
import type { User } from '@supabase/supabase-js';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LegalSheet, type LegalSheetDoc } from '../../components/legal-sheet';
import { Button } from '../../components/ui/button';
import { Checkbox } from '../../components/ui/checkbox';
import { Field } from '../../components/ui/field';
import { Logo } from '../../components/ui/logo';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { BirthDateField } from '../../components/welcome/birth-date-field';
import { useI18n } from '../../i18n/i18n';
import { signOut, useSession } from '../../lib/session';
import { usePageGutter } from '../../lib/tablet';

// Første skærm efter login, som /welcome i apps/app (docs/STORY_FLOW.md):
// navn, fødselsdag, samtykke 1 som sit eget påkrævede flueben, det valgfri
// analyse-flueben, og vilkårene accepteres med "Fortsæt". Ingen flueben er sat
// på forhånd (docs/DOMAIN.md, "Samtykke"). Der er ingen vej udenom, kun "Log ud";
// (app)/_layout viser kun denne skærm, til profilen er færdig.
export default function Welcome() {
  const { session } = useSession();
  // (app) vises kun med en session.
  return session ? <WelcomeForm user={session.user} /> : null;
}

const small = 'text-[16px] leading-[24px]';
const link = `${small} font-sans-medium underline`;

function WelcomeForm({ user }: { user: User }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const gutter = usePageGutter(480);
  const { data: profile } = useProfile(user.id);
  const update = useUpdateProfile(user.id);
  // Navnet, som det står i feltet; null til brugeren har skrevet i det. Så når
  // Apples navn med, selv hvis det gemmes lige efter, at skærmen er åbnet.
  const [typedName, setTypedName] = useState<string | null>(null);
  const name = typedName ?? profile?.name ?? providerFirstName(user.user_metadata) ?? '';
  const [birthDate, setBirthDate] = useState(profile?.birthDate ?? null);
  const [storyConsent, setStoryConsent] = useState(false);
  const [analyticsConsent, setAnalyticsConsent] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalSheetDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ready = name.trim() !== '' && birthDate !== null && storyConsent;

  function submit() {
    const input = UpdateProfileSchema.safeParse({ name, birthDate, storyConsent, analyticsConsent });
    if (!input.success) {
      setError(t('welcome.errorInvalid'));
      return;
    }
    setError(null);
    // Når profilen er gemt, skifter (app)/_layout selv til biblioteket.
    update.mutate(input.data, { onError: () => setError(t('welcome.errorGeneric')) });
  }

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1">
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16, ...gutter }}
        contentContainerClassName="flex-grow gap-8 px-6"
        keyboardShouldPersistTaps="handled"
      >
        <View className="flex-row items-center justify-between">
          <Logo height={28} />
          <Pressable accessibilityRole="button" onPress={signOut} hitSlop={8} className="min-h-12 justify-center active:opacity-60">
            <Text className="text-[16px] leading-[24px]" muted>{t('welcome.signOut')}</Text>
          </Pressable>
        </View>
        <Text variant="h1" accessibilityRole="header">{t('welcome.title')}</Text>
        <View className="gap-5">
          <Field label={t('welcome.name')} value={name} onChangeText={setTypedName} kind="givenName" />
          <BirthDateField value={birthDate} onChange={setBirthDate} />
        </View>
        <View className="gap-4">
          <Checkbox checked={storyConsent} onChange={setStoryConsent}>
            <Text className={small}>
              {t('welcome.storyConsent')}{' '}
              <Text className={link} onPress={() => setLegalDoc('storyConsent')}>
                {t('welcome.storyRead')}
              </Text>
            </Text>
          </Checkbox>
          <Checkbox checked={analyticsConsent} onChange={setAnalyticsConsent}>
            <Text className={small}>
              {t('welcome.analytics')} {t('welcome.optional')}
            </Text>
          </Checkbox>
        </View>

        {/* Vilkårene accepteres med knappen; kun samtykket kræver et flueben. */}
        <View className="mt-auto gap-4">
          {error ? <ErrorToast message={error} onClose={() => setError(null)} /> : null}
          <View className="items-center">
            <Text variant="bodySm" className="text-center">
              {t('welcome.termsBefore')}{' '}
              <Text variant="bodySm" className="font-sans-medium underline" onPress={() => setLegalDoc('terms')}>
                {t('welcome.termsLink')}
              </Text>
            </Text>
            <Pressable accessibilityRole="link" onPress={() => setLegalDoc('privacy')} hitSlop={8} className="py-1 active:opacity-60">
              <Text variant="bodySm" className="text-center">
                {t('welcome.termsMiddle')}{' '}
                <Text variant="bodySm" className="font-sans-medium underline">{t('welcome.privacyLink')}</Text>
              </Text>
            </Pressable>
          </View>
          <Button
            label={t(update.isPending ? 'welcome.submitting' : 'welcome.submit')}
            loading={update.isPending}
            disabled={!ready}
            onPress={submit}
          />
        </View>
      </ScrollView>
      <LegalSheet doc={legalDoc} onClose={() => setLegalDoc(null)} />
    </KeyboardAvoidingView>
  );
}
