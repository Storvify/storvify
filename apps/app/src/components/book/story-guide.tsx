import { useI18n } from '../../i18n/i18n';
import { CheckIcon, MicIcon, PencilIcon } from '../icons';
import { HelpBookIcon, HelpSheet } from './help-sheet';

// Forklaringen af "Overblik": bogens kort, bogens rejse, "Se og ret dine svar"
// og "Fortsæt, hvor du slap". Den åbnes med ?-knappen i toppen. Knappen
// "Fortsæt, hvor du slap" står kun på siden, mens der fortælles (`telling`),
// så punktet om den vises kun dér.
export function StoryGuide({
  open,
  onClose,
  telling,
}: {
  open: boolean;
  onClose: () => void;
  telling: boolean;
}) {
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
        ...(telling
          ? [
              {
                key: 'continue',
                icon: (
                  <span className="flex size-8 items-center justify-center rounded-full bg-accent text-accent-content">
                    <MicIcon className="size-4" />
                  </span>
                ),
                title: t('storyGuide.continue.title'),
                text: t('storyGuide.continue.text'),
              },
            ]
          : []),
      ]}
    />
  );
}
