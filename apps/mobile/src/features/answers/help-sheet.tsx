import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Icon } from '../../components/icons';
import { Button } from '../../components/ui/button';
import { Sheet } from '../../components/ui/sheet';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { markSeen, seen } from '../interview/seen';

export type HelpItem = { key: string; icon: ReactNode; title: string; text: string };

/**
 * En sides hjælpeark, der åbner af sig selv første gang på enheden, når
 * `ready` er sand. Lukkes det, er det set.
 */
export function useGuide(seenKey: string, ready: boolean) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    void seen(seenKey).then((was) => {
      if (active && !was) setOpen(true);
    });
    return () => {
      active = false;
    };
  }, [seenKey, ready]);
  return {
    open,
    show: () => setOpen(true),
    close: () => {
      markSeen(seenKey);
      setOpen(false);
    },
  };
}

/** Webbens HelpSheet: en titel og højst 3-4 punkter med et lille billede. */
export function HelpSheet({ title, items, onClose }: { title: string; items: HelpItem[]; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Sheet
      onClose={onClose}
      header={
        <Text variant="h1" accessibilityRole="header" className="text-[26px] leading-[32px]">
          {title}
        </Text>
      }
    >
      {(close) => (
        <ScrollView className="shrink" contentContainerClassName="gap-5 px-6 pb-6 pt-5">
          {items.map((item) => (
            <View key={item.key} className="flex-row gap-4">
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                className="w-12 items-center pt-0.5"
              >
                {item.icon}
              </View>
              <View className="min-w-0 flex-1 gap-0.5">
                <Text className="font-sans-bold">{item.title}</Text>
                <Text muted>{item.text}</Text>
              </View>
            </View>
          ))}
          <Button label={t('help.done')} onPress={close} className="mt-2" />
        </ScrollView>
      )}
    </Sheet>
  );
}

/** ?-knappen i toppen, der åbner arket. */
export function HelpButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      className="mr-2 h-10 w-10 items-center justify-center rounded-full bg-base-200 active:bg-base-300"
    >
      <Icon name="help" size={20} />
    </Pressable>
  );
}
