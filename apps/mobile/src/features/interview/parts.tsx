import { useStartFacts } from '@storvify/api-client';
import { bookPath, topicMinutes, type Answer } from '@storvify/shared';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '../../components/icons';
import { Button } from '../../components/ui/button';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { SideSlot } from './slots';
import { TopicRing } from './topic-progress';
import { Loader } from '../../components/ui/loader';
import { ErrorToast } from '../../components/ui/toast';

// Idéerne til et åbent spørgsmål står højst så mange ad gangen, og knappen
// skifter til de næste; de deles ligeligt, så sidste omgang ikke står med én.
const IDEAS_AT_A_TIME = 5;

/** Idéerne til et åbent spørgsmål ("Du kan f.eks. fortælle om"). Kun til at læse. */
export function Ideas({ prompts }: { prompts: string[] }) {
  const { t } = useI18n();
  const [turn, setTurn] = useState(0);
  const turns = Math.ceil(prompts.length / IDEAS_AT_A_TIME);
  const size = Math.ceil(prompts.length / turns);
  const shown = prompts.slice((turn % turns) * size, ((turn % turns) + 1) * size);
  return (
    <View className="flex-row items-end gap-2">
      <View className="flex-1 flex-row flex-wrap gap-1.5">
        {shown.map((prompt) => (
          <View key={prompt} className="rounded-box bg-base-100 px-3.5 py-1.5">
            <Text variant="bodySm">{prompt}</Text>
          </View>
        ))}
      </View>
      {turns > 1 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('interview.ideasMore')}
          onPress={() => setTurn(turn + 1)}
          hitSlop={8}
          className="h-9 w-9 items-center justify-center rounded-full active:bg-base-300"
        >
          <Icon name="shuffle" size={16} />
        </Pressable>
      )}
    </View>
  );
}

/** "Går du i stå?": knappen folder spørgsmålets ledetråde ud under sig. */
export function Stuck({ prompts }: { prompts: string[] }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <View className="mt-6 items-start gap-3">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        className="min-h-11 flex-row items-center gap-2 rounded-field bg-base-200 px-4 active:bg-base-300"
      >
        <Text variant="bodySm" className="font-sans-medium">
          {t('interview.promptsTitle')}
        </Text>
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={16} />
      </Pressable>
      {open && (
        <View className="w-full gap-2 rounded-box bg-base-200 px-5 py-4">
          {prompts.map((prompt) => (
            <View key={prompt} className="flex-row gap-2.5">
              <View className="mt-[9px] h-1.5 w-1.5 rounded-full bg-primary" />
              <Text variant="body" className="flex-1 text-[17px] leading-[24px]">
                {prompt}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/**
 * Venstre plads i bunden: en ring, der fyldes efter, hvor meget der er
 * fortalt under emnet, med antallet af svar. Et tryk åbner det fortalte.
 * Uden svar står en dæmpet, tom ring, der ikke kan trykkes.
 */
export function ToldButton({ answers, goal, onOpen }: { answers: Answer[]; goal: number; onOpen: () => void }) {
  const { t } = useI18n();
  const ring = <TopicRing minutes={topicMinutes(answers)} goal={goal} />;
  if (answers.length === 0) {
    return <SideSlot icon={ring} label={t('interview.toldShort')} accessibilityLabel={t('interview.toldNone')} />;
  }
  return (
    <SideSlot
      icon={ring}
      badge={answers.length}
      label={t('interview.toldShort')}
      accessibilityLabel={t('interview.toldCount', { count: answers.length })}
      onPress={onOpen}
    />
  );
}

// Tager det længere end så længe at gemme lyden, står der det.
const SLOW_SAVE_MS = 15_000;

/** Mens lyden gemmes, så man kan se, at der sker noget. */
export function SavingAnswer() {
  const { t } = useI18n();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_SAVE_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View accessibilityRole="progressbar" className="items-center gap-3 py-2">
      <Text variant="body" className="font-sans-medium">
        {t('interview.savingAnswer')}
      </Text>
      <Loader size={24} label={false} />
      {slow && (
        <Text variant="bodySm" muted className="text-center">
          {t('interview.savingSlow')}
        </Text>
      )}
    </View>
  );
}

/**
 * Alle emner er fortalt (designet I5): man kan gå svarene igennem først eller
 * samle bogen med det samme. Under mærket for en hel bog er "Fortæl mere"
 * vejen videre; over det er det et tilbud.
 */
export function Finished({
  id,
  topics,
  total,
  answers,
  enough,
  onMore,
}: {
  id: string;
  topics: number;
  total: number;
  answers: number;
  enough: boolean;
  onMore: () => void;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const start = useStartFacts(id);
  const review = () => router.push(bookPath(id, 'answers') as Href);
  return (
    <View className="items-center pb-16 pt-10">
      <View className="h-20 w-20 items-center justify-center rounded-full bg-primary">
        <Icon name="check" size={40} color={colors.primaryContent} />
      </View>
      <Text variant="h1" accessibilityRole="header" className="mt-7 text-center">
        {t(enough ? 'interview.done' : 'interview.doneMore')}
      </Text>
      <Text variant="body" muted className="mt-3 text-center">
        {t('interview.doneLead', { topics, total })}
      </Text>
      <View className="mt-1 flex-row gap-3">
        <Text variant="bodySm" muted>
          {t('interview.doneStats.topics', { topics })}
        </Text>
        <Text variant="bodySm" muted>
          {t('interview.doneStats.answers', { answers })}
        </Text>
      </View>
      <View className="mt-10 w-full gap-5 rounded-box border border-base-300 bg-base-200 p-6">
        <View className="gap-1.5">
          <Text variant="body" className="font-sans-bold">
            {t(enough ? 'interview.reviewTitle' : 'interview.moreTitle')}
          </Text>
          <Text variant="body" muted>
            {t(enough ? 'interview.reviewLead' : 'interview.moreLead')}
          </Text>
        </View>
        {start.isError && <ErrorToast message={t('facts.startError')} />}
        <View className="gap-2">
          {!enough && <Button icon="mic" label={t('interview.tellMore')} onPress={onMore} />}
          <Button variant={enough ? 'primary' : 'ghost'} label={t('interview.reviewAnswers')} onPress={review} />
          {enough && (
            <Button
              variant="ghost"
              label={t('interview.buildNow')}
              loading={start.isPending}
              onPress={() =>
                start.mutate(undefined, { onSuccess: () => router.push(bookPath(id, 'facts') as Href) })
              }
            />
          )}
          {enough && <Button variant="ghost" label={t('interview.tellMore')} onPress={onMore} />}
        </View>
      </View>
    </View>
  );
}
