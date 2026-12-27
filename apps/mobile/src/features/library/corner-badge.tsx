import { bookPath, formatDuration, type Book } from '@storvify/shared';
import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Icon, type IconName } from '../../components/icons';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { Ring } from '../interview/topic-progress';
import { counted } from './links';
import { useTablet } from '../../lib/tablet';

const BOX = 'h-9 flex-row items-center gap-1.5 rounded-field border border-base-300 bg-base-100 pl-1.5 pr-2.5 md:h-[44px] md:gap-[8px] md:pl-[8px] md:pr-[16px]';

/**
 * Mærket på bogkortet (webbens CornerBadge): en ring med det fortalte eller
 * skrevne, mens bogen laves, en lås før købet, og en genvej til at lytte,
 * læse eller gennemlæse, når den er klar.
 */
export function CornerBadge({ book }: { book: Book }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const tablet = useTablet();
  const { stage } = book.progress;

  if (stage === 'sample') {
    return (
      <View className={BOX}>
        <Dot icon="lock" />
        <Label>{t('books.lockedBadge')}</Label>
      </View>
    );
  }
  if (stage === 'review') {
    return (
      <Shortcut
        icon="book"
        label={t('books.reviewBadge')}
        spoken={t('books.review', { title: book.title })}
        href={bookPath(book, 'review')}
      />
    );
  }
  if (stage === 'ready') {
    if (book.audioSeconds === 0) {
      return (
        <Shortcut
          icon="book"
          label={t('books.readBadge')}
          spoken={t('books.read', { title: book.title })}
          href={bookPath(book, 'read')}
        />
      );
    }
    const duration = formatDuration(book.audioSeconds, t);
    return (
      <Shortcut
        icon="play"
        label={duration}
        spoken={t('books.listen', { title: book.title, duration })}
        href={`${bookPath(book, 'read')}?play=1`}
      />
    );
  }

  const counting = counted(book);
  const { done, total } = book[counting];
  // Fortæl frit har intet at tælle, før AI'en har fundet emnerne. Så står der,
  // hvad man skal gøre: fortælle.
  if (total === 0) {
    return (
      <View className={BOX}>
        <Dot icon="mic" />
        <Label>{t('books.tellBadge')}</Label>
      </View>
    );
  }
  return (
    <View accessible accessibilityLabel={t(`books.${counting}`, { done, total })} className={BOX}>
      {done >= total ? <Dot icon="check" /> : <Ring size={tablet ? 28 : 20} stroke={tablet ? 4 : 3} share={done / total} track={colors.base300} />}
      <Label>{t('books.progress', { done, total })}</Label>
    </View>
  );
}

function Shortcut({ icon, label, spoken, href }: { icon: IconName; label: string; spoken: string; href: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={() => router.push(href as Href)}
      hitSlop={8}
      className={`${BOX} active:bg-base-200`}
    >
      <Dot icon={icon} />
      <Label>{label}</Label>
    </Pressable>
  );
}

function Dot({ icon }: { icon: IconName }) {
  const { colors } = useTheme();
  const tablet = useTablet();
  const small = icon === 'play' ? 9 : 12;
  return (
    <View className="h-5 w-5 items-center justify-center rounded-full bg-primary md:h-[28px] md:w-[28px]">
      <Icon name={icon} size={tablet ? small + 4 : small} color={colors.primaryContent} />
    </View>
  );
}

// Mærket ligger oven på kortet ved siden af menuen, så det vokser ikke med
// tekststørrelsen (som på web). Kortets tekst siger det samme.
export function Label({ children }: { children: string }) {
  const tablet = useTablet();
  return (
    <Text numberOfLines={1} maxFontSizeMultiplier={1.1} className="font-sans-medium" style={tablet ? { fontSize: 15, lineHeight: 20 } : { fontSize: 13, lineHeight: 18 }}>
      {children}
    </Text>
  );
}
