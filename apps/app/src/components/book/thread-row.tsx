import type { ReactNode } from 'react';
import { HelpIcon, MicIcon, PencilIcon } from '../icons';

// Én række i tråden: margenen med afsnittets mærke (mikrofon for indtalt,
// blyant for skrevet) og stregen ned til næste række, og indholdet til højre.
// Uden `kind` står der kun stregen, fx ud for et opfølgende spørgsmål.
export function ThreadRow({
  kind,
  line = false,
  children,
}: {
  kind?: 'voice' | 'text' | 'question';
  line?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3">
      <div aria-hidden className="flex flex-col items-center">
        {kind === 'voice' && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MicIcon className="size-4" />
          </span>
        )}
        {kind === 'question' && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-base-content text-base-100">
            <HelpIcon className="size-4" />
          </span>
        )}
        {kind === 'text' && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-base-300 sv-muted">
            <PencilIcon className="size-4" />
          </span>
        )}
        {line && <span className="w-px flex-1 bg-base-300" />}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
