import { useI18n } from '../../i18n/i18n';
import { useMedia } from '../ui/drag-to-close';
import { MessageIcon } from '../icons';
import { HelpBookIcon, HelpSheet } from './help-sheet';
import { TopicBar, TopicRing } from './topic-progress';

const SEEN_KEY = 'storvify.answersGuideSeen';

// Er guiden lukket én gang på denne enhed, åbner den ikke af sig selv igen.
// Lageret kan være spærret (privat vindue); så vises den som før.
export function answersGuideSeen() {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Intet gemt; guiden kan åbne igen næste gang.
  }
}

// Forklaringen af "Dine svar": kortene, numrene, stregerne, nye spørgsmål og
// bogens bjælke. Den åbner af sig selv første gang, og ?-knappen i toppen
// åbner den igen. Lukkes den, er den set.
export function AnswersGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  // Stregerne står kun på kortene fra sm, så punktet om dem vises kun dér.
  const wide = useMedia('(min-width: 640px)');
  return (
    <HelpSheet
      open={open}
      onClose={() => {
        markSeen();
        onClose();
      }}
      title={t('answersGuide.title')}
      items={[
        {
          key: 'topics',
          icon: <TopicRing minutes={1} written={false} goal={3} />,
          title: t('answersGuide.topics.title'),
          text: t('answersGuide.topics.text'),
        },
        ...(wide
          ? [
              {
                key: 'questions',
                icon: <TopicBar answered={2} />,
                title: t('answersGuide.questions.title'),
                text: t('answersGuide.questions.text'),
              },
            ]
          : []),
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
