import { useI18n } from '../../i18n/i18n';
import { BookOpenIcon, CheckIcon, MessageIcon } from '../icons';
import { HelpSheet } from './help-sheet';

const SEEN_KEY = 'storvify.reviewGuideSeen';

// Er guiden lukket én gang på denne enhed, åbner den ikke af sig selv igen.
// Lageret kan være spærret (privat vindue); så vises den som før.
export function reviewGuideSeen() {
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

// Forklaringen af gennemlæsningen: læs hvert kapitel, bed om en ændring, og
// godkend bogen til sidst. Den åbner af sig selv første gang, og ?-knappen i
// toppen åbner den igen. Lukkes den, er den set.
export function ReviewGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const icon = 'flex size-8 items-center justify-center rounded-full';
  return (
    <HelpSheet
      open={open}
      onClose={() => {
        markSeen();
        onClose();
      }}
      title={t('reviewGuide.title')}
      items={[
        {
          key: 'read',
          icon: (
            <span className={`${icon} bg-base-200`}>
              <BookOpenIcon className="size-4" />
            </span>
          ),
          title: t('reviewGuide.read.title'),
          text: t('reviewGuide.read.text'),
        },
        {
          key: 'change',
          icon: (
            <span className={`${icon} bg-base-200`}>
              <MessageIcon className="size-4" />
            </span>
          ),
          title: t('reviewGuide.change.title'),
          text: t('reviewGuide.change.text'),
        },
        {
          key: 'approve',
          icon: (
            <span className={`${icon} bg-primary text-primary-content`}>
              <CheckIcon className="size-4" />
            </span>
          ),
          title: t('reviewGuide.approve.title'),
          text: t('reviewGuide.approve.text'),
        },
      ]}
    />
  );
}
