import { useI18n } from '../../i18n/i18n';
import { MessageIcon } from '../icons';
import { guideSeen } from '../../lib/guide-seen';
import { HelpBookIcon, HelpSheet } from './help-sheet';
import { TopicRing } from './topic-progress';

const SEEN_KEY = 'storvify.answersGuideSeen';

export const answersGuideSeen = () => guideSeen(SEEN_KEY);

// Forklaringen af "Dine svar": kortene, nye spørgsmål og bogens bjælke. Den åbner af sig selv første gang, og ?-knappen i toppen
// åbner den igen. Lukkes den, er den set.
export function AnswersGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <HelpSheet
      open={open}
      onClose={onClose}
      seenKey={SEEN_KEY}
      title={t('answersGuide.title')}
      items={[
        {
          key: 'topics',
          icon: <TopicRing minutes={1} written={false} goal={3} />,
          title: t('answersGuide.topics.title'),
          text: t('answersGuide.topics.text'),
        },
        {
          key: 'followUps',
          icon: (
            <span className="flex size-8 items-center justify-center rounded-full bg-accent/15">
              <MessageIcon className="size-4 text-accent" />
            </span>
          ),
          title: t('answersGuide.followUps.title'),
          text: t('answersGuide.followUps.text'),
        },
        {
          key: 'book',
          icon: <HelpBookIcon />,
          title: t('answersGuide.book.title'),
          text: t('answersGuide.book.text'),
        },
      ]}
    />
  );
}
