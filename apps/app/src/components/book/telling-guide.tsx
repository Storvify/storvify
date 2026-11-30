import { useI18n } from '../../i18n/i18n';
import { LightbulbIcon, ListIcon, MessageIcon, MicIcon, SwitchIcon } from '../icons';
import { HelpSheet, type HelpItem } from './help-sheet';

// Forklaringen af den måde, emnet fortælles på (docs/STORY_FLOW.md, "To måder
// at fortælle på"). Den åbnes med ?-knappen i interviewet og skifter med
// måden: `open` er ét åbent spørgsmål, man fortæller frit til (også
// brugerens egen periode), `broad` er tre underemner med hjælpespørgsmål. Det,
// der før stod som en lang tekst under spørgsmålet, står her.
export function TellingGuide({
  open,
  onClose,
  way,
  minimum,
  canSwitch,
}: {
  open: boolean;
  onClose: () => void;
  way: 'open' | 'broad';
  // Minutter, der skal være fortalt, før der kommer spørgsmål (kun `open`).
  minimum: number | null;
  // Bogen kan skifte måde her, så knappen, der gør det, forklares.
  canSwitch: boolean;
}) {
  const { t } = useI18n();
  const icon = 'size-6';
  const items: HelpItem[] =
    way === 'open'
      ? [
          {
            key: 'tell',
            icon: <MicIcon className={icon} />,
            title: t('tellingGuide.open.tell.title'),
            text: t('tellingGuide.open.tell.text'),
          },
          {
            key: 'questions',
            icon: <MessageIcon className={icon} />,
            title: t('tellingGuide.open.questions.title', { minimum: minimum ?? 0 }),
            text: t('tellingGuide.open.questions.text'),
          },
        ]
      : [
          {
            key: 'subtopics',
            icon: <ListIcon className={icon} />,
            title: t('tellingGuide.broad.subtopics.title'),
            text: t('tellingGuide.broad.subtopics.text'),
          },
          {
            key: 'help',
            icon: <LightbulbIcon className={icon} />,
            title: t('tellingGuide.broad.help.title'),
            text: t('tellingGuide.broad.help.text'),
          },
          {
            key: 'deeper',
            icon: <MessageIcon className={icon} />,
            title: t('tellingGuide.broad.deeper.title'),
            text: t('tellingGuide.broad.deeper.text'),
          },
        ];
  if (canSwitch) {
    items.push({
      key: 'switch',
      icon: <SwitchIcon className={icon} />,
      title: t(`tellingGuide.${way}.switch.title`),
      text: t(`tellingGuide.${way}.switch.text`),
    });
  }
  return <HelpSheet open={open} onClose={onClose} title={t(`tellingGuide.${way}.title`)} items={items} />;
}
