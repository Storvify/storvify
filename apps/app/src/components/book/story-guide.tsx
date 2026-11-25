import { useI18n } from '../../i18n/i18n';
import { CheckIcon, PencilIcon } from '../icons';
import { HelpBookIcon, HelpSheet } from './help-sheet';

// Forklaringen af "Overblik": bogens kort, bogens rejse og "Se og ret dine
// svar". Den åbnes med ?-knappen i toppen.
export function StoryGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <HelpSheet
      open={open}
      onClose={onClose}
      title={t('storyGuide.title')}
      items={[
        {
          key: 'book',
          icon: <HelpBookIcon />,
          title: t('storyGuide.book.title'),
          text: t('storyGuide.book.text'),
        },
        {
          key: 'journey',
          icon: (
            <span className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-content">
              <CheckIcon className="size-4" />
            </span>
          ),
          title: t('storyGuide.journey.title'),
          text: t('storyGuide.journey.text'),
        },
        {
          key: 'answers',
          icon: <PencilIcon className="size-6" />,
          title: t('storyGuide.answers.title'),
          text: t('storyGuide.answers.text'),
        },
      ]}
    />
  );
}
