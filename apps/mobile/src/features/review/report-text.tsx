import { useBookChapters, useReportChapter } from '@storvify/api-client';
import {
  CHAPTER_REPORT_NOTE_MAX,
  ChapterReportReasonSchema,
  type BookChapter,
  type ChapterReportReason,
} from '@storvify/shared';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { Icon, type IconName } from '../../components/icons';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Loader } from '../../components/ui/loader';
import { Sheet } from '../../components/ui/sheet';
import { Text } from '../../components/ui/text';
import { ErrorToast } from '../../components/ui/toast';
import { useI18n } from '../../i18n/i18n';
import { useTheme } from '../../lib/theme';
import { Box } from './chapter-request';

// Meldinger om bogens tekst (docs/BOOK_PIPELINE.md, "Meldinger om teksten").
// I gennemlæsningen står valgene under det afsnit, man trykker på. Hvor
// teksten ikke kan ændres (smagsprøven og en færdig bog), åbner et link et ark.

type Paragraph = BookChapter['paragraphs'][number];

/** Det, brugeren vil med et afsnit i gennemlæsningen. */
export type ParagraphAction = 'change' | 'notSaid' | 'report';

const ACTIONS = [
  { action: 'change', icon: 'pencil', label: 'request.open' },
  { action: 'notSaid', icon: 'notSaid', label: 'report.notSaid' },
  { action: 'report', icon: 'flag', label: 'report.open' },
] as const satisfies readonly { action: ParagraphAction; icon: IconName; label: string }[];

export function ParagraphActions({
  onChoose,
  onClose,
}: {
  onChoose: (action: ParagraphAction) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <Box>
      <BoxTitle title={t('report.choose')} onClose={onClose} />
      <View className="gap-2">
        {ACTIONS.map(({ action, icon, label }) => (
          <Pressable
            key={action}
            accessibilityRole="button"
            onPress={() => onChoose(action)}
            className="min-h-14 flex-row items-center gap-3 rounded-2xl bg-base-100 px-4 py-3 active:bg-base-300"
          >
            <Icon name={icon} size={20} />
            <Text variant="body" className="flex-1 font-sans-medium">
              {t(label)}
            </Text>
          </Pressable>
        ))}
      </View>
    </Box>
  );
}

/** "Anmeld teksten" under afsnittet. Bagefter kan det også skrives om. */
export function ReportPanel({
  bookId,
  index,
  paragraphId,
  onChange,
  onClose,
}: {
  bookId: string;
  index: number;
  paragraphId: string;
  onChange: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [sent, setSent] = useState(false);
  return (
    <Box>
      <BoxTitle title={t(sent ? 'report.thanks' : 'report.title')} onClose={onClose} />
      {sent ? (
        <View className="gap-2">
          <Text variant="body" className="mb-1">
            {t('report.rewrite')}
          </Text>
          <Button label={t('request.open')} onPress={onChange} />
          <Button variant="ghost" label={t('report.leave')} onPress={onClose} />
        </View>
      ) : (
        <ReportForm
          bookId={bookId}
          index={index}
          paragraphId={paragraphId}
          // "Det har jeg ikke sagt" er et valg for sig i gennemlæsningen.
          reasons={ChapterReportReasonSchema.exclude(['not_said']).options}
          on="box"
          onSent={() => setSent(true)}
        />
      )}
    </Box>
  );
}

/** Linket, hvor teksten kun kan læses. `shown` er afsnittene på skærmen. */
export function ReportTextLink({
  bookId,
  index,
  shown,
}: {
  bookId: string;
  index: number;
  shown?: (paragraph: Paragraph) => boolean;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        className="min-h-11 flex-row items-center gap-2 self-center rounded-full px-4 active:bg-base-200"
      >
        <Icon name="flag" size={18} />
        <Text variant="bodySm">{t('report.link')}</Text>
      </Pressable>
      {open ? <ReportSheet bookId={bookId} index={index} shown={shown} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function ReportSheet({
  bookId,
  index,
  shown = () => true,
  onClose,
}: {
  bookId: string;
  index: number;
  shown?: (paragraph: Paragraph) => boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const { data, isPending } = useBookChapters(bookId);
  const paragraphs = data?.chapters.find((c) => c.index === index)?.paragraphs.filter(shown) ?? [];
  const [picked, setPicked] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  // Er der kun ét afsnit, er der intet at vælge.
  const paragraphId = paragraphs.length === 1 ? paragraphs[0]!.id : picked;
  return (
    <Sheet
      onClose={onClose}
      header={
        <Text variant="h3" accessibilityRole="header" accessibilityLiveRegion="polite">
          {t(sent ? 'report.thanks' : paragraphId ? 'report.title' : 'report.pick')}
        </Text>
      }
    >
      {(close) => (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3 px-6 pb-6 pt-4">
          {sent ? (
            <Button label={t('request.close')} onPress={close} />
          ) : paragraphId ? (
            <ReportForm
              bookId={bookId}
              index={index}
              paragraphId={paragraphId}
              reasons={ChapterReportReasonSchema.options}
              on="sheet"
              onSent={() => setSent(true)}
            />
          ) : isPending ? (
            <Loader />
          ) : paragraphs.length === 0 ? (
            <Alert message={t('report.error')} />
          ) : (
            paragraphs.map((paragraph) => (
              <Pressable
                key={paragraph.id}
                accessibilityRole="button"
                onPress={() => setPicked(paragraph.id)}
                className="min-h-14 justify-center rounded-2xl bg-base-200 px-4 py-3 active:bg-base-300"
              >
                <Text variant="body" numberOfLines={3}>
                  {paragraph.text}
                </Text>
              </Pressable>
            ))
          )}
        </ScrollView>
      )}
    </Sheet>
  );
}

// Grunden til meldingen. Kun "Noget andet" har et tekstfelt.
function ReportForm({
  bookId,
  index,
  paragraphId,
  reasons,
  on,
  onSent,
}: {
  bookId: string;
  index: number;
  paragraphId: string;
  reasons: readonly ChapterReportReason[];
  // Fladen, formularen står på, så valgene skiller sig ud fra den.
  on: 'box' | 'sheet';
  onSent: () => void;
}) {
  const { t } = useI18n();
  const { colors, textScale } = useTheme();
  const report = useReportChapter(bookId);
  const [reason, setReason] = useState<ChapterReportReason | null>(null);
  const [note, setNote] = useState('');

  function send() {
    if (!reason) return;
    // Fejlen vises fra report.isError.
    report
      .mutateAsync({ index, paragraphId, reason, note: reason === 'other' ? note : undefined })
      .then(onSent, () => undefined);
  }

  return (
    <View className="gap-3">
      <View accessibilityRole="radiogroup" className="gap-2">
        {reasons.map((option) => {
          const checked = reason === option;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ checked, disabled: report.isPending }}
              disabled={report.isPending}
              onPress={() => setReason(option)}
              className={`min-h-14 flex-row items-center gap-3 rounded-2xl px-4 py-3 ${checked ? 'bg-primary/10' : on === 'box' ? 'bg-base-100' : 'bg-base-200'}`}
            >
              <View className="h-5 w-5 items-center justify-center rounded-full border-2 border-primary">
                {checked && <View className="h-2.5 w-2.5 rounded-full bg-primary" />}
              </View>
              <Text variant="body" className="flex-1">
                {t(`report.reason.${option}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {reason === 'other' && (
        <TextInput
          multiline
          editable={!report.isPending}
          value={note}
          onChangeText={setNote}
          maxLength={CHAPTER_REPORT_NOTE_MAX}
          placeholder={t('report.notePlaceholder')}
          placeholderTextColor={`${colors.baseContent}99`}
          accessibilityLabel={t('report.notePlaceholder')}
          textAlignVertical="top"
          style={{ fontSize: 18 * textScale, lineHeight: 27 * textScale }}
          className="max-h-48 min-h-28 rounded-input border border-field bg-base-100 px-4 py-3 font-sans text-base-content"
        />
      )}
      <Text variant="bodySm" muted>
        {t('report.privacy')}
      </Text>
      {report.isError && <ErrorToast message={t('report.error')} />}
      <Button label={t('report.send')} loading={report.isPending} disabled={!reason} onPress={send} />
    </View>
  );
}

function BoxTitle({ title, onClose }: { title: string; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <View className="flex-row items-start gap-3">
      <Text variant="body" className="flex-1 font-sans-bold" accessibilityLiveRegion="polite">
        {title}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('request.close')}
        onPress={onClose}
        hitSlop={8}
        className="-mr-1 -mt-1 h-10 w-10 items-center justify-center rounded-full active:bg-base-300"
      >
        <Icon name="close" size={20} />
      </Pressable>
    </View>
  );
}
