import { useProfile, useUpdateProfile } from '@storvify/api-client';
import { providerFirstName, UpdateProfileSchema } from '@storvify/shared';
import type { User } from '@supabase/supabase-js';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { LegalSheet, type LegalSheetDoc } from '../../components/legal-sheet';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Checkbox } from '../../components/ui/checkbox';
import { Field } from '../../components/ui/field';
import { Logo } from '../../components/ui/logo';
import { Text } from '../../components/ui/text';
import { BirthDateField } from '../../components/welcome/birth-date-field';
import { useI18n } from '../../i18n/i18n';
import { signOut, useSession } from '../../lib/session';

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

function WelcomeForm({ user }: { user: User }) {
  const { t } = useI18n();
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
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScrollView contentContainerClassName="flex-grow justify-center gap-6 px-4 py-16" keyboardShouldPersistTaps="handled">
        <Logo />
        <View className="gap-2">
          <Text variant="h1" accessibilityRole="header">{t('welcome.title')}</Text>
          <Text variant="lead" muted>{t('welcome.lead')}</Text>
        </View>
        <Field label={t('welcome.name')} value={name} onChangeText={setTypedName} kind="givenName" />
        <BirthDateField value={birthDate} onChange={setBirthDate} />
        <Text variant="bodySm" muted>{t('welcome.note')}</Text>

        {/* De to samtykker står som rækker under en streg, som på web. */}
        <View className="gap-4 border-t border-base-300 pt-5">
          <Checkbox checked={storyConsent} onChange={setStoryConsent}>
            <Text variant="bodySm">
              {t('welcome.storyConsent')}{' '}
              <Text variant="bodySm" className="font-sans-medium underline" onPress={() => setLegalDoc('storyConsent')}>
                {t('welcome.storyRead')}
              </Text>
            </Text>
          </Checkbox>
          <Checkbox checked={analyticsConsent} onChange={setAnalyticsConsent}>
            <Text variant="bodySm" className="font-sans-medium">
              {t('welcome.analytics')} <Text variant="bodySm" muted>{t('welcome.optional')}</Text>
            </Text>
            <Text variant="bodySm" muted>{t('welcome.analyticsHint')}</Text>
          </Checkbox>
        </View>

        {/* Vilkårene accepteres med knappen; kun samtykket kræver et flueben. */}
        <Text variant="bodySm" muted>
          {t('welcome.termsBefore')}{' '}
          <Text variant="bodySm" className="font-sans-medium underline" onPress={() => setLegalDoc('terms')}>
            {t('welcome.termsLink')}
          </Text>{' '}
          {t('welcome.termsMiddle')}{' '}
          <Text variant="bodySm" className="font-sans-medium underline" onPress={() => setLegalDoc('privacy')}>
            {t('welcome.privacyLink')}
          </Text>
          .
        </Text>

        {error ? <Alert message={error} /> : null}
        <Button
          label={t(update.isPending ? 'welcome.submitting' : 'welcome.submit')}
          loading={update.isPending}
          disabled={!ready}
          onPress={submit}
        />
        <View className="items-center gap-1">
          <Text variant="bodySm" muted className="text-center">{t('welcome.signedInAs', { email: user.email ?? '' })}</Text>
          <Button variant="ghost" icon="logOut" label={t('welcome.signOut')} onPress={signOut} />
        </View>
      </ScrollView>
      <LegalSheet doc={legalDoc} onClose={() => setLegalDoc(null)} />
    </KeyboardAvoidingView>
  );
}
