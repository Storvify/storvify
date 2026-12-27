import {
  useProfile,
  useSessions,
  useSignOutSession,
  useUpdateAnalyticsConsent,
  useUpdateAvatar,
  useUpdateDisplay,
  useUpdateLocale,
} from '@storvify/api-client';
import { deviceName, isAppleRelayEmail, LocaleSchema, since, type DeviceKind, type TextSize, type Theme } from '@storvify/shared';
import type { User } from '@supabase/supabase-js';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useI18n } from '../../i18n/i18n';
import { appUrl } from '../../lib/api';
import { Icon, type IconName } from '../icons';
import { Text } from '../ui/text';
import { Avatar, pickSquareJpeg } from './avatar';
import { DeleteAccountSheet } from './delete-account-sheet';
import { EmailSheet } from './email-sheet';
import { NameSheet } from './name-sheet';
import { Row, RowButton, Segmented, Switch } from './rows';

// Indstillingernes sektioner, som /settings/:section i apps/app. Alt gemmes i
// profilen med det samme og gælder både i appen og på web.

export const settingsSections = ['account', 'display', 'theme', 'privacy', 'devices'] as const;
export type SettingsSection = (typeof settingsSections)[number];

export const sectionIcons: Record<SettingsSection, IconName> = {
  account: 'user',
  display: 'type',
  theme: 'theme',
  privacy: 'shield',
  devices: 'devices',
};

export function SectionRows({ section, user }: { section: SettingsSection; user: User }) {
  if (section === 'account') return <AccountRows user={user} />;
  if (section === 'display') return <DisplayRows userId={user.id} />;
  if (section === 'theme') return <ThemeRows userId={user.id} />;
  if (section === 'privacy') return <PrivacyRows userId={user.id} />;
  return <DevicesRows userId={user.id} />;
}

// Mail og adgangskode skiftes på web indtil videre; skærmene til det hører
// til konto-flowene. Kun Apples skjulte adresse skiftes her (EmailRow).
function AccountRows({ user }: { user: User }) {
  const { t } = useI18n();
  const openWeb = () => Linking.openURL(`${appUrl}/settings/account`);
  return (
    <>
      <AvatarRow userId={user.id} />
      <NameRow userId={user.id} />
      <EmailRow user={user} openWeb={openWeb} />
      <Row label={t('settings.password')} hint={t('settings.passwordHint')}>
        <RowButton label={t('settings.change')} onPress={openWeb} accessibilityHint={t('mobile.settings.opensWeb')} />
      </Row>
      <LanguageRow userId={user.id} />
      <DeleteAccountRow userId={user.id} />
    </>
  );
}

// Apples skjulte adresse vises ikke; kunden kan skrive sin egen i stedet. Er der
// oprettet en adgangskode, skal den tastes først, og det sker på web.
function EmailRow({ user, openWeb }: { user: User; openWeb: () => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const hidden = isAppleRelayEmail(user.email);
  const inApp = hidden && user.user_metadata.has_password !== true;
  return (
    <Row label={t('settings.email')} hint={hidden ? t('settings.emailHidden') : (user.email ?? t('settings.notSet'))}>
      <RowButton
        label={t(hidden ? 'settings.add' : 'settings.edit')}
        onPress={inApp ? () => setOpen(true) : openWeb}
        accessibilityHint={inApp ? undefined : t('mobile.settings.opensWeb')}
      />
      {open ? <EmailSheet user={user} onClose={() => setOpen(false)} /> : null}
    </Row>
  );
}

function AvatarRow({ userId }: { userId: string }) {
  const { t } = useI18n();
  const profile = useProfile(userId).data;
  const url = profile?.avatarUrl ?? null;
  const update = useUpdateAvatar(userId);
  const [unreadable, setUnreadable] = useState(false);

  async function choose() {
    setUnreadable(false);
    let image: Blob | null;
    try {
      image = await pickSquareJpeg();
    } catch {
      setUnreadable(true);
      return;
    }
    if (image) update.mutate(image);
  }

  const hint = unreadable
    ? t('settings.avatarUnreadable')
    : update.isError
      ? t('settings.saveError')
      : update.isPending
        ? t('settings.avatarSaving')
        : t('settings.avatarHint');

  return (
    <View className="flex-row items-center gap-3 py-4">
      <Avatar name={profile?.name ?? null} url={url} size={56} />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="font-sans-bold">{t('settings.avatar')}</Text>
        <Text variant="bodySm" muted>
          {hint}
        </Text>
      </View>
      <View className="shrink-0 gap-2">
        <RowButton label={t(url ? 'settings.change' : 'settings.add')} onPress={() => void choose()} disabled={update.isPending} />
        {url ? <RowButton label={t('settings.avatarRemove')} onPress={() => update.mutate(null)} disabled={update.isPending} /> : null}
      </View>
    </View>
  );
}

function NameRow({ userId }: { userId: string }) {
  const { t } = useI18n();
  const name = useProfile(userId).data?.name ?? null;
  const [open, setOpen] = useState(false);
  return (
    <Row label={t('settings.name')} hint={name ?? t('settings.notSet')}>
      <RowButton label={t('settings.edit')} onPress={() => setOpen(true)} />
      {open ? <NameSheet userId={userId} name={name ?? ''} onClose={() => setOpen(false)} /> : null}
    </Row>
  );
}

function DeleteAccountRow({ userId }: { userId: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <Row label={t('deleteAccount.title')} hint={t('deleteAccount.hint')}>
      <RowButton label={t('deleteAccount.open')} onPress={() => setOpen(true)} accessibilityHint={t('deleteAccount.title')} />
      {open ? <DeleteAccountSheet userId={userId} onClose={() => setOpen(false)} /> : null}
    </Row>
  );
}

// Sproget gemmes i profilen; (app)/_layout skifter appen, når profilen er gemt.
function LanguageRow({ userId }: { userId: string }) {
  const { t, locale } = useI18n();
  const update = useUpdateLocale(userId);
  return (
    <View className="gap-3 border-t border-base-300 py-4">
      <View className="gap-0.5">
        <Text className="font-sans-bold">{t('settings.language')}</Text>
        {update.isError ? (
          <Text variant="bodySm" muted>
            {t('settings.languageError')}
          </Text>
        ) : null}
      </View>
      <Segmented
        label={t('settings.language')}
        value={update.isPending ? update.variables.locale : locale}
        options={LocaleSchema.options.map((option) => ({ value: option, label: t(`locale.${option}`) }))}
        onChange={(next) => {
          if (next !== locale) update.mutate({ locale: next });
        }}
      />
    </View>
  );
}

const textSizes: { value: TextSize; label: 'settings.textNormal' | 'settings.textLarge' | 'settings.textXl' }[] = [
  { value: 'normal', label: 'settings.textNormal' },
  { value: 'large', label: 'settings.textLarge' },
  { value: 'xlarge', label: 'settings.textXl' },
];

// Tekststørrelse og høj kontrast gælder hele appen med det samme
// (DisplayProvider i (app)/_layout). "Vis teksten, mens jeg taler" er kun
// design på web og er udeladt her, til den virker.
function DisplayRows({ userId }: { userId: string }) {
  const { t } = useI18n();
  const { data: profile } = useProfile(userId);
  const update = useUpdateDisplay(userId);
  const failed = (field: 'textSize' | 'highContrast') => update.isError && field in (update.variables ?? {});
  const textSize = profile?.textSize ?? 'normal';
  const highContrast = profile?.highContrast ?? false;

  return (
    <>
      <View className="gap-3 py-4">
        <View className="gap-0.5">
          <Text className="font-sans-bold">{t('settings.textSize')}</Text>
          <Text variant="bodySm" muted>
            {failed('textSize') ? t('settings.saveError') : t('settings.textSizeHint')}
          </Text>
        </View>
        <Segmented
          label={t('settings.textSize')}
          value={textSize}
          options={textSizes.map(({ value, label }) => ({ value, label: t(label) }))}
          onChange={(value) => update.mutate({ textSize: value })}
        />
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className="rounded-[14px] bg-base-200 px-4 py-3.5">
          <Text>{t('settings.textPreview')}</Text>
        </View>
      </View>
      <Row label={t('settings.contrast')} hint={failed('highContrast') ? t('settings.saveError') : t('settings.contrastHint')}>
        <Switch label={t('settings.contrast')} on={highContrast} onPress={() => update.mutate({ highContrast: !highContrast })} />
      </Row>
    </>
  );
}

const themes: { value: Theme; label: 'settings.themeSystem' | 'settings.themeLight' | 'settings.themeDark' }[] = [
  { value: 'system', label: 'settings.themeSystem' },
  { value: 'light', label: 'settings.themeLight' },
  { value: 'dark', label: 'settings.themeDark' },
];

function ThemeRows({ userId }: { userId: string }) {
  const { t } = useI18n();
  const { data: profile } = useProfile(userId);
  const update = useUpdateDisplay(userId);
  return (
    <View className="gap-4 py-4">
      <Text variant="bodySm" muted>
        {update.isError ? t('settings.saveError') : t('settings.themeHint')}
      </Text>
      <Segmented
        label={t('settings.theme.title')}
        value={profile?.theme ?? 'light'}
        options={themes.map(({ value, label }) => ({ value, label: t(label) }))}
        onChange={(value) => update.mutate({ theme: value })}
      />
    </View>
  );
}

// Analyse-samtykket (docs/DOMAIN.md, "Samtykke"). Et nej sletter tidspunktet med det samme.
function PrivacyRows({ userId }: { userId: string }) {
  const { t } = useI18n();
  const { data: profile } = useProfile(userId);
  const update = useUpdateAnalyticsConsent(userId);
  const on = update.isPending ? update.variables.consent : (profile?.analyticsConsent ?? false);
  return (
    <Row first label={t('settings.analytics')} hint={update.isError ? t('settings.saveError') : t('settings.analyticsHint')}>
      <Switch label={t('settings.analytics')} on={on} onPress={() => update.mutate({ consent: !on })} />
    </Row>
  );
}

const deviceIcons: Record<DeviceKind, IconName> = { phone: 'phone', tablet: 'tablet', computer: 'computer' };

// Enhederne kommer fra Supabases auth.sessions. Denne enhed står øverst og
// logges ud med Log ud på oversigten, så den har ingen knap her.
function DevicesRows({ userId }: { userId: string }) {
  const { t, locale } = useI18n();
  const { data: sessions, isError } = useSessions(userId);
  const signOut = useSignOutSession(userId);

  if (isError)
    return (
      <Text variant="bodySm" muted className="py-5">
        {t('settings.devicesError')}
      </Text>
    );
  if (!sessions) return null;
  const others = sessions.filter((session) => !session.current);

  return (
    <>
      {signOut.isError ? (
        <Text variant="bodySm" accessibilityRole="alert" className="py-4 text-error">
          {t('settings.signOutError')}
        </Text>
      ) : null}
      {sessions.map((session, index) => {
        const name = deviceName(session, t);
        return (
          <View
            key={session.id}
            className={`min-h-[72px] flex-row items-center gap-3 py-4 ${index === 0 && !signOut.isError ? '' : 'border-t border-base-300'}`}
          >
            <View className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-base-200">
              <Icon name={session.kind ? deviceIcons[session.kind] : 'devices'} size={20} />
            </View>
            <View className="min-w-0 flex-1 gap-0.5">
              <Text className="font-sans-bold">{name}</Text>
              <Text variant="bodySm" muted>
                {session.current ? t('settings.thisDevice') : t('settings.lastActive', { when: since(session.lastActiveAt, locale) })}
              </Text>
            </View>
            {session.current ? null : (
              <RowButton
                label={t('logout')}
                onPress={() => signOut.mutate(session.id)}
                disabled={signOut.isPending}
                accessibilityHint={t('settings.signOutDevice', { device: name })}
              />
            )}
          </View>
        );
      })}
      {others.length > 1 ? (
        <Row label={t('settings.signOutOthers')} hint={t('settings.signOutOthersHint')}>
          <RowButton label={t('logout')} onPress={() => signOut.mutate(undefined)} disabled={signOut.isPending} />
        </Row>
      ) : null}
    </>
  );
}
