import { bookPath, currentStagePath, newBookPath, type Book, type PayableBooks, type SentBookStage } from '@storvify/shared';
import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { CoverStripe } from '../../components/book/book-cover';
import { Icon, type IconName } from '../../components/icons';
import { ProgressBar } from '../../components/ui/progress-bar';
import { Text } from '../../components/ui/text';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { counted, openBook } from './links';

// Trin, hvor brugeren taler, så knappen viser en mikrofon.
const talking: SentBookStage[] = ['interview', 'memories'];

/**
 * "Fortsæt hvor du slap" (webbens sv-panel): bogen, brugeren sidst var i gang
 * med, hvor langt den er, og knappen til dens aktuelle trin.
 */
export function ContinueCard({ book }: { book: Book }) {
  const { t } = useI18n();
  const { stage, percent, actor } = book.progress;
  // Bogen er skrevet, men låst, til den bliver købt: intet at fortsætte og ingen bjælke at fylde.
  const locked = stage === 'sample';
  const counting = counted(book);
  const path = currentStagePath(book);
  const icon: IconName = locked ? 'lock' : talking.some((item) => item === stage) ? 'mic' : 'book';
  return (
    <Panel
      eyebrow={
        <Eyebrow>
          {t(
            locked
              ? 'continue.readyEyebrow'
              : stage === 'writing' || (stage === 'voicing' && actor !== 'user')
                ? 'continue.writingEyebrow'
                : 'continue.eyebrow',
          )}
        </Eyebrow>
      }
      cover={<CoverStripe cover={book.coverColor} />}
      title={book.title}
      lines={
        locked
          ? [t('continue.readyLead')]
          : // Under oplæsningen arbejder vi: "Kapitel 6 af 6" ville ligne, at der var noget at gøre.
            stage === 'voicing'
            ? [t(actor === 'user' ? 'books.stage.voicing.user' : 'continue.voicingLead')]
            : book[counting].total > 0
            ? [t(`continue.lastActive.${counting}`, book[counting])]
            : []
      }
      percent={locked ? undefined : percent}
      icon={icon}
      label={t(`continue.button.${stage}`)}
      onPress={() => (path ? router.push(path as Href) : openBook(book))}
    />
  );
}

/**
 * Den samme boks til en bruger uden bøger: et eksempel, der viser, hvad der
 * kommer til at stå her, og en knap, der begynder den første bog i appen.
 */
export function ExampleContinueCard() {
  const { t } = useI18n();
  return (
    <Panel
      faded
      eyebrow={
        <View className="flex-row flex-wrap items-center gap-2">
          <Eyebrow>{t('continue.eyebrow')}</Eyebrow>
          <View className="rounded-full bg-base-content/10 px-2.5 py-0.5">
            <Text className="font-sans-bold text-[13px] leading-[18px]">{t('continue.example.badge')}</Text>
          </View>
        </View>
      }
      cover={<CoverStripe cover="cream" />}
      title={t('continue.example.title')}
      lines={[t('continue.example.lead'), t('continue.example.when')]}
      icon="plus"
      label={t('continue.example.button')}
      onPress={() => router.push(newBookPath() as Href)}
    />
  );
}

/** Forsiden uden bøger, når turen er slut: én boks, der begynder den første bog. */
export function FirstBookCard() {
  const { t } = useI18n();
  return (
    <Panel
      title={t('library.empty')}
      lines={[t('books.newHint')]}
      icon="plus"
      label={t('continue.example.button')}
      onPress={() => router.push(newBookPath() as Href)}
    />
  );
}

function Eyebrow({ children }: { children: string }) {
  return (
    <Text variant="label" muted>
      {children}
    </Text>
  );
}

/** En bog, en anden beder brugeren betale (docs/DOMAIN.md, "En voksen betaler"). */
export function PayableCard({ book }: { book: PayableBooks['books'][number] }) {
  const { t } = useI18n();
  return (
    <Panel
      cover={<CoverStripe cover={book.coverColor} />}
      title={book.fromName ? t('payer.from', { from: book.fromName }) : t('payer.fromNoName')}
      lines={[book.title]}
      icon="card"
      label={t('payer.seePrice')}
      onPress={() => router.push(bookPath(book.id, 'pay') as Href)}
    />
  );
}

function Panel({
  eyebrow,
  cover,
  title,
  lines,
  percent,
  icon,
  label,
  onPress,
  faded = false,
}: {
  eyebrow?: ReactNode;
  cover?: ReactNode;
  title: string;
  lines: string[];
  percent?: number;
  icon: IconName;
  label: string;
  onPress: () => void;
  // Eksemplet er nedtonet, så det ikke ligner en rigtig bog.
  faded?: boolean;
}) {
  const { t } = useI18n();
  const { colors, scheme } = useTheme();
  // I mørk står knappen lys (primary) som de andre hovedknapper; i lys er den koral.
  const dark = scheme === 'dark';
  return (
    <View className="gap-5 rounded-box border border-base-300 bg-base-200 p-5 md:px-[40px] md:py-[32px]">
      {/* Eksemplets mærke står over den nedtonede del, så det kan læses. */}
      {faded ? eyebrow : null}
      <View className={`flex-row gap-3 ${faded ? 'opacity-60' : ''}`}>
        {cover}
        <View className="min-w-0 flex-1 gap-1">
          {faded ? null : eyebrow}
          <Text variant="h3" accessibilityRole="header" numberOfLines={3} className="font-sans-bold text-[22px] leading-[27px] md:text-[28px] md:leading-[34px]">
            {title}
          </Text>
          {lines.map((line) => (
            <Text key={line} variant="bodySm" muted className="md:text-[18px] md:leading-[27px]">
              {line}
            </Text>
          ))}
        </View>
      </View>
      {percent === undefined ? null : (
        <View className="flex-row items-center gap-3">
          <View className="flex-1">
            <ProgressBar percent={percent} accessibilityLabel={title} />
          </View>
          <Text variant="bodySm" className="font-sans-medium" importantForAccessibility="no" accessibilityElementsHidden>
            {t('progress.percent', { percent })}
          </Text>
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        className={`min-h-14 flex-row items-center justify-center gap-2 rounded-field px-6 py-2 active:opacity-80 md:self-start md:px-[28px] ${dark ? 'bg-primary' : 'bg-secondary'}`}
      >
        <Icon name={icon} size={22} color={dark ? colors.primaryContent : colors.secondaryContent} />
        <Text className={`shrink text-center font-sans-bold ${dark ? 'text-primary-content' : 'text-secondary-content'}`}>{label}</Text>
      </Pressable>
    </View>
  );
}
