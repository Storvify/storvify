import { useProfile, useUpdateDisplay } from '@storvify/api-client';
import type { Theme } from '@storvify/shared';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n/i18n';
import { useSystemDark } from '../../lib/theme';
import { guideSeen, markGuideSeen } from '../../lib/guide-seen';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { ThemePicker } from './theme-picker';

// Temaet er ikke en del af onboardingen (4. dec. 2026). Står enheden i mørk
// visning, men Storvify i lys, spørges der i stedet i et ark, når man er
// logget ind og lander i biblioteket. Arket viser de samme billeder af temaerne
// som Indstillinger. "Prøv nu" eller et tryk på et billede skifter med det
// samme, og arket spørger så, om man vil beholde det. Svaret huskes på enheden, så
// spørgsmålet kun kommer én gang.
const SEEN_KEY = 'storvify.darkModeHint';

// En ny bruger har nok at sætte sig ind i, så der spørges først efter en uge.
const WAIT_MS = 7 * 24 * 60 * 60 * 1000;

// createdAt er, hvornår kontoen blev oprettet.
export function DarkModeHint({ userId, createdAt }: { userId: string; createdAt: string }) {
  const profile = useProfile(userId).data;
  const systemDark = useSystemDark();
  // Afgøres, når siden åbnes: arket skal blive stående, når temaet skifter, og
  // det må ikke komme lige efter onboardingen.
  const [open, setOpen] = useState(
    () =>
      !guideSeen(SEEN_KEY) &&
      systemDark &&
      profile?.onboarded === true &&
      profile.theme === 'light' &&
      Date.now() - Date.parse(createdAt) >= WAIT_MS,
  );

  if (!open || !profile) return null;

  return (
    <DarkModeDialog
      userId={userId}
      theme={profile.theme}
      onClose={() => {
        markGuideSeen(SEEN_KEY);
        setOpen(false);
      }}
    />
  );
}

// Escape, klik udenfor og et træk ned lader temaet stå, som det er: "Nej tak"
// før prøven og "Behold" efter.
function DarkModeDialog({
  userId,
  theme,
  onClose,
}: {
  userId: string;
  theme: Theme;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const update = useUpdateDisplay(userId);
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  const triedAt = useRef(0);
  // Kan valget ikke gemmes, rulles temaet tilbage, og arket spørger igen.
  const trying = theme !== 'light';

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const close = () => ref.current?.close();

  return (
    <dialog
      ref={ref}
      // Under prøven er siden bag arket klar, så man kan se det nye udseende.
      className={`modal modal-bottom sm:modal-middle ${trying ? 'bg-transparent! backdrop-blur-none!' : ''}`}
      aria-labelledby="dark-mode-title"
      onClose={onClose}
    >
      <motion.div
        {...drag.sheet}
        className={`modal-box flex flex-col p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-lg sm:p-8 bg-base-100 ${trying ? 'border border-base-300' : ''}`}
      >
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <div aria-live="polite">
          <h2 id="dark-mode-title" className="text-22 font-bold leading-tight">
            {t(trying ? 'darkHint.keepTitle' : 'darkHint.title')}
          </h2>
          <p className="sv-muted mt-2 text-pretty leading-relaxed">
            {t(trying ? 'darkHint.keepText' : 'darkHint.text')}
          </p>
        </div>
        <div className="mt-5">
          <ThemePicker
            name="dark-hint"
            labelledBy="dark-mode-title"
            value={theme}
            onChange={(value) => update.mutate({ theme: value })}
          />
        </div>
        <div className="modal-action mt-6 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => {
              if (trying) update.mutate({ theme: 'light' });
              close();
            }}
            className="btn btn-lg btn-ghost"
          >
            {t(trying ? 'darkHint.back' : 'darkHint.no')}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!trying) {
                triedAt.current = Date.now();
                update.mutate({ theme: 'system' });
                return;
              }
              // Et dobbelttryk på "Prøv nu" må ikke også trykke "Behold".
              if (Date.now() - triedAt.current > 500) close();
            }}
            className="btn btn-lg btn-primary font-bold"
          >
            {t(trying ? 'darkHint.keep' : 'darkHint.yes')}
          </button>
        </div>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t(trying ? 'darkHint.keep' : 'darkHint.no')}</button>
      </form>
    </dialog>
  );
}
