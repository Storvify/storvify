import { useGiveVoiceConsent } from '@storvify/api-client';
import { VOICE_CONSENT_VERSION } from '@storvify/shared';
import { useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { Icon, type IconName } from '../../components/icons';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { appUrl } from '../../lib/api';
import { markSeen, seen } from './seen';
import { Sheet } from '../../components/ui/sheet';

// Interviewets guides: mini-guiden første gang, hjælpearket om måden, emnet
// fortælles på (?-knappen), og spørgsmålet om stemmen (samtykke 2). Som på
// web (components/book/interview-guide.tsx, telling-guide.tsx og
// voice-consent-dialog.tsx).

const GUIDE_SEEN = 'storvify.guideSeen';
const voiceAskedKey = (bookId: string) => `storvify.voiceAsked.${bookId}`;

export const interviewGuideSeen = () => seen(GUIDE_SEEN);
export const voiceAsked = (bookId: string) => seen(voiceAskedKey(bookId));

// Illustrationerne ligger på webappen (public/guide), så appen ikke skal have en kopi.
const STEPS = [
  { key: 'guide.1', image: '5627fe19-f6d2-40d0-b44b-f5afd9705cb2.png' },
  { key: 'guide.2', image: 'b54a530a-a3e3-4ab3-82bc-554c6f31f0c0.png' },
  { key: 'guide.3', image: '86d622a0-8872-4b57-a0cd-820f3d5a2684.png' },
] as const;

/**
 * Mini-guiden, første gang man skal fortælle (docs/STORY_FLOW.md). "Spring
 * over", "Start interviewet" og luk markerer den som set.
 */
export function InterviewGuide({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const [step, setStep] = useState(1);
  const current = STEPS[step - 1]!;
  const last = step === STEPS.length;
  function done() {
    markSeen(GUIDE_SEEN);
    onClose();
  }
  return (
    <Sheet
      onClose={done}
      header={
        <View
          accessibilityLabel={t('guide.progress', { current: step, total: STEPS.length })}
          className="flex-row gap-1.5 pt-3"
        >
          {STEPS.map((s, i) => (
            <View key={s.key} className={`h-1.5 w-10 rounded-full ${i < step ? 'bg-primary' : 'bg-base-300'}`} />
          ))}
        </View>
      }
    >
      {(close) => (
        <ScrollView contentContainerClassName="px-6 pb-6 pt-4">
          <Image
            key={current.image}
            source={{ uri: `${appUrl}/guide/${current.image}` }}
            accessible={false}
            resizeMode="contain"
            className="h-48 w-full"
          />
          <Text variant="bodySm" muted className="mt-4">
            {t('guide.progress', { current: step, total: STEPS.length })}
          </Text>
          <Text variant="h1" accessibilityRole="header" className="mt-1 text-[28px] leading-[34px]">
            {t(`${current.key}.title`)}
          </Text>
          <Text variant="body" muted className="mt-3">
            {t(`${current.key}.text`)}
          </Text>
          <View className="mt-8 gap-2">
            <Button label={t(last ? 'guide.start' : 'guide.next')} onPress={last ? close : () => setStep(step + 1)} />
            {step > 1 ? (
              <Button variant="ghost" label={t('guide.back')} onPress={() => setStep(step - 1)} />
            ) : (
              <Button variant="ghost" label={t('guide.skip')} onPress={close} />
            )}
          </View>
        </ScrollView>
      )}
    </Sheet>
  );
}

type HelpItem = { key: string; icon: IconName; title: string; text: string };

/**
 * Forklaringen af den måde, emnet fortælles på (docs/STORY_FLOW.md, "To
 * måder at fortælle på"): `open` er ét åbent spørgsmål, man fortæller frit
 * til, `broad` er tre underemner med hjælpespørgsmål.
 */
export function TellingGuide({
  onClose,
  way,
  minimum,
  canSwitch,
}: {
  onClose: () => void;
  way: 'open' | 'broad';
  // Minutter, der skal være fortalt, før der kommer spørgsmål (kun `open`).
  minimum: number | null;
  // Bogen kan skifte måde her, så knappen, der gør det, forklares.
  canSwitch: boolean;
}) {
  const { t } = useI18n();
  const items: HelpItem[] =
    way === 'open'
      ? [
          { key: 'tell', icon: 'mic', title: t('tellingGuide.open.tell.title'), text: t('tellingGuide.open.tell.text') },
          {
            key: 'questions',
            icon: 'message',
            title: t('tellingGuide.open.questions.title', { minimum: minimum ?? 0 }),
            text: t('tellingGuide.open.questions.text'),
          },
        ]
      : [
          {
            key: 'subtopics',
            icon: 'list',
            title: t('tellingGuide.broad.subtopics.title'),
            text: t('tellingGuide.broad.subtopics.text'),
          },
          { key: 'help', icon: 'lightbulb', title: t('tellingGuide.broad.help.title'), text: t('tellingGuide.broad.help.text') },
          {
            key: 'deeper',
            icon: 'message',
            title: t('tellingGuide.broad.deeper.title'),
            text: t('tellingGuide.broad.deeper.text'),
          },
        ];
  if (canSwitch) {
    items.push({
      key: 'switch',
      icon: 'switch',
      title: t(`tellingGuide.${way}.switch.title`),
      text: t(`tellingGuide.${way}.switch.text`),
    });
  }
  return (
    <Sheet
      onClose={onClose}
      header={
        <Text variant="h1" accessibilityRole="header" className="text-[26px] leading-[32px]">
          {t(`tellingGuide.${way}.title`)}
        </Text>
      }
    >
      {(close) => (
        <ScrollView contentContainerClassName="gap-5 px-6 pb-6 pt-5">
          {items.map((item) => (
            <View key={item.key} className="flex-row gap-4">
              <View className="h-11 w-11 items-center justify-center rounded-full bg-base-200">
                <Icon name={item.icon} size={24} />
              </View>
              <View className="flex-1 gap-1">
                <Text variant="body" className="font-sans-bold">
                  {item.title}
                </Text>
                <Text variant="bodySm" muted>
                  {item.text}
                </Text>
              </View>
            </View>
          ))}
          <Button label={t('help.done')} onPress={close} className="mt-2" />
        </ScrollView>
      )}
    </Sheet>
  );
}

/**
 * Første gang samtykke 2 spørges om: før mini-guiden, når kontoen ikke har
 * sagt ja (docs/STORY_FLOW.md, "Samtykke"). Ja og nej har samme vægt. Et nej
 * gemmes ikke; spørgsmålet kommer igen i købsboksen på smagsprøven.
 */
export function VoiceConsentSheet({ bookId, onDone }: { bookId: string; onDone: () => void }) {
  const { t } = useI18n();
  const consent = useGiveVoiceConsent(bookId);
  function finish() {
    markSeen(voiceAskedKey(bookId));
    onDone();
  }
  return (
    <Sheet
      onClose={finish}
      header={
        <Text variant="h1" accessibilityRole="header" className="text-[28px] leading-[34px]">
          {t('voiceConsent.title')}
        </Text>
      }
    >
      {(close) => (
        <ScrollView contentContainerClassName="px-6 pb-6 pt-3">
          <Text variant="body" muted>
            {t('voiceConsent.text')}
          </Text>
          <View className="mt-5 gap-3">
            {(['voice.point.own', 'voice.point.delete', 'voice.point.withdraw'] as const).map((key) => (
              <View key={key} className="flex-row gap-3">
                <Icon name="check" size={20} />
                <Text variant="body" className="flex-1">
                  {t(key)}
                </Text>
              </View>
            ))}
          </View>
          <View className="mt-5 rounded-box border border-base-300 bg-base-200 p-4">
            <Text variant="body">{t('voice.consent')}</Text>
          </View>
          <Text variant="bodySm" muted className="mt-3">
            {t('voiceConsent.later')}
          </Text>
          {consent.isError && (
            <View className="mt-3">
              <Alert message={t('voice.error')} />
            </View>
          )}
          {/* Ja og nej har samme størrelse; nej er ikke gemt væk. */}
          <View className="mt-6 gap-2">
            <Button
              label={t('voiceConsent.yes')}
              loading={consent.isPending}
              onPress={() => consent.mutate({ consentVersion: VOICE_CONSENT_VERSION }, { onSuccess: close })}
            />
            <Button variant="soft" label={t('voiceConsent.no')} disabled={consent.isPending} onPress={close} />
          </View>
        </ScrollView>
      )}
    </Sheet>
  );
}
