import { useI18n } from '../../i18n/i18n';
import { CheckIcon } from '../icons';
import { guideSeen } from '../../lib/guide-seen';
import { HelpSheet } from './help-sheet';

const SEEN_KEY = 'storvify.factsGuideSeen';

export const factsGuideSeen = () => guideSeen(SEEN_KEY);

// Forklaringen af faktatjekket: tidslinjen, det vi er i tvivl om, og at man
// retter listen og trykker "Det passer". Den åbner af sig selv første gang, og ?-knappen i toppen
// åbner den igen. Lukkes den, er den set.
export function FactsGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <HelpSheet
      open={open}
      onClose={onClose}
      seenKey={SEEN_KEY}
      title={t('factsGuide.title')}
      items={[
        {
          key: 'timeline',
          icon: (
            <span className="flex w-10 items-center">
              <span className="size-2.5 shrink-0 rounded-full bg-primary" />
              <span className="h-0.5 flex-1 bg-base-300" />
              <span className="size-3 shrink-0 rounded-full bg-secondary ring-4 ring-secondary/20" />
            </span>
          ),
          title: t('factsGuide.timeline.title'),
          text: t('factsGuide.timeline.text'),
        },
        {
          key: 'doubt',
          icon: (
            <span className="flex h-6 items-center rounded-full bg-secondary/20 px-2 text-xs font-bold">
              ?
            </span>
          ),
          title: t('factsGuide.doubt.title'),
          text: t('factsGuide.doubt.text'),
        },
        {
          key: 'check',
          icon: (
            <span className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-content">
              <CheckIcon className="size-4" />
            </span>
          ),
          title: t('factsGuide.check.title'),
          text: t('factsGuide.check.text'),
        },
      ]}
    />
  );
}
