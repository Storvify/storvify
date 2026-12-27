import { useBookStory, useBookTopics, useUpdateTopics } from '@storvify/api-client';
import { bookPath, inBookOrder } from '@storvify/shared';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookSummary, BookSummaryBar, TopicList } from '../../components/setup/topic-picker';
import { Button } from '../../components/ui/button';
import { Header } from '../../components/ui/header';
import { Loading } from '../../components/ui/loading';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { useI18n } from '../../i18n/i18n';
import { BackTo } from './back-to';
import { usePageGutter } from '../../lib/tablet';

/**
 * "Ret emnerne" (webbens pages/book/topics.tsx): "Din bog" øverst, så
 * rækkefølgen ses først, og kataloget under. Emner med svar er låst. Er der
 * fortalt nok til bogen, hedder siden "Tilføj emne".
 */
export function TopicsScreen({ id }: { id: string }) {
  const { t, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const gutter = usePageGutter();
  const catalog = useBookTopics(id, locale);
  const update = useUpdateTopics(id, locale);
  const enough = useBookStory(id, locale).data?.enough ?? false;
  const [selected, setSelected] = useState<string[] | null>(null);

  if (catalog.isPending) return <Loading />;
  if (catalog.error || !catalog.data.editable) return <BackTo href={bookPath(id, 'story')} />;
  const { topics, min, max, order } = catalog.data;
  const chosen =
    selected ??
    inBookOrder(
      topics.filter((topic) => topic.selected).map((topic) => topic.key),
      order,
    );
  const valid = chosen.length >= min && chosen.length <= max;

  return (
    <View className="flex-1 bg-base-100">
      <Header title={t(enough ? 'topics.addTitle' : 'topics.title')} backLabel={t('topics.back')} />
      <ScrollView className="flex-1" contentContainerClassName="gap-8 px-4 pb-8 pt-4" contentContainerStyle={gutter}>
        <BookSummary topics={topics} selected={chosen} min={min} max={max} onChange={setSelected} />
        <TopicList topics={topics} selected={chosen} onChange={setSelected} max={max} />
      </ScrollView>
      <View
        style={{ paddingBottom: Math.max(insets.bottom, 16), ...gutter }}
        className="gap-3 border-t border-base-300 bg-base-100 px-4 pt-3"
      >
        {update.isError ? <ErrorToast message={t('flow.error')} /> : null}
        {enough ? (
          <Text variant="bodySm" muted>
            {t('topics.addNote')}
          </Text>
        ) : null}
        <BookSummaryBar topics={topics} selected={chosen} min={min} max={max} />
        <Button
          label={t('topics.save')}
          loading={update.isPending}
          disabled={!valid}
          onPress={() =>
            update.mutate({ topics: chosen }, { onSuccess: () => router.dismissTo(bookPath(id, 'story') as Href) })
          }
        />
      </View>
    </View>
  );
}
