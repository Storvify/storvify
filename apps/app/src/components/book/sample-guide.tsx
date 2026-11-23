import { useI18n } from '../../i18n/i18n';
import { BookOpenIcon, CardIcon, HeadphonesIcon, MicIcon } from '../icons';
import { HelpSheet } from './help-sheet';

const ICON = 'flex size-8 items-center justify-center rounded-full bg-base-200';

// Forklaringen af smagsprøven: hvad man læser og hører, stemmevalget, købet
// og hvad der sker bagefter. ?-knappen i toppen åbner den. Den åbner ikke af
// sig selv, så man møder sin egen tekst først.
export function SampleGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <HelpSheet
      open={open}
      onClose={onClose}
      title={t('sampleGuide.title')}
      items={[
        {
          key: 'listen',
          icon: (
            <span className={ICON}>
              <HeadphonesIcon className="size-4" />
            </span>
          ),
          title: t('sampleGuide.listen.title'),
          text: t('sampleGuide.listen.text'),
        },
        {
          key: 'voice',
          icon: (
            <span className={ICON}>
              <MicIcon className="size-4" />
            </span>
          ),
          title: t('sampleGuide.voice.title'),
          text: t('sampleGuide.voice.text'),
        },
        {
          key: 'buy',
          icon: (
            <span className={ICON}>
              <CardIcon className="size-4" />
            </span>
          ),
          title: t('sampleGuide.buy.title'),
          text: t('sampleGuide.buy.text'),
        },
        {
          key: 'after',
          icon: (
            <span className={ICON}>
              <BookOpenIcon className="size-4" />
            </span>
          ),
          title: t('sampleGuide.after.title'),
          text: t('sampleGuide.after.text'),
        },
      ]}
    />
  );
}
