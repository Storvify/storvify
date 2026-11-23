import { useI18n } from '../../i18n/i18n';
import { CheckIcon, PencilIcon } from '../icons';
import { HelpSheet } from './help-sheet';

const SEEN_KEY = 'storvify.factsGuideSeen';

// Er guiden lukket én gang på denne enhed, åbner den ikke af sig selv igen.
// Lageret kan være spærret (privat vindue); så vises den som før.
export function factsGuideSeen() {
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

// Forklaringen af faktatjekket: tidslinjen, det vi er i tvivl om, listen og
// "Det passer". Den åbner af sig selv første gang, og ?-knappen i toppen
// åbner den igen. Lukkes den, er den set.
export function FactsGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <HelpSheet
      open={open}
      onClose={() => {
        markSeen();
        onClose();
      }}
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
          key: 'list',
          icon: (
            <span className="flex size-8 items-center justify-center rounded-full bg-base-200">
              <PencilIcon className="size-4" />
            </span>
          ),
          title: t('factsGuide.list.title'),
          text: t('factsGuide.list.text'),
        },
        {
          key: 'approve',
          icon: (
            <span className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-content">
              <CheckIcon className="size-4" />
            </span>
          ),
          title: t('factsGuide.approve.title'),
          text: t('factsGuide.approve.text'),
        },
      ]}
    />
  );
}
