import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { duration, ease } from '../lib/motion';

export interface ToastMessage {
  // Nyt id: beskeden læses op igen, og tiden starter forfra.
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

const SHOWN_MS = 6000;

/** En kort besked nederst med fx "Fortryd". Tiden står stille, mens man peger på den eller er i den. */
export function Toast({ message, onClose }: { message: ToastMessage | null; onClose: () => void }) {
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-[max(1.5rem,env(safe-area-inset-bottom))] z-40 flex justify-center"
    >
      <AnimatePresence mode="popLayout">
        {message && <Body key={message.id} message={message} onClose={onClose} />}
      </AnimatePresence>
    </div>
  );
}

function Body({ message, onClose }: { message: ToastMessage; onClose: () => void }) {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held) return;
    const timer = setTimeout(onClose, SHOWN_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onClose er ny i hver render og må ikke nulstille tiden.
  }, [held]);
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: duration.fast } }}
      transition={{ duration: duration.base, ease: ease.out }}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className="pointer-events-auto flex min-h-12 items-center gap-4 rounded-full bg-base-content py-1 pr-2 pl-5 text-[15px] text-base-100"
    >
      <span className={message.action ? '' : 'pr-3'}>{message.text}</span>
      {message.action && (
        <button
          type="button"
          onClick={message.action.run}
          className="h-10 rounded-full px-4 font-bold transition-colors hover:bg-base-100/12 focus-visible:outline-base-100 focus-visible:-outline-offset-2"
        >
          {message.action.label}
        </button>
      )}
    </motion.div>
  );
}
