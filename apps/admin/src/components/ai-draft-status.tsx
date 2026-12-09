import { hasStatus, useAiDraft } from '@storvify/api-client';
import { useState } from 'react';
import { useI18n } from '../i18n/i18n';
import { clearAiDraft, useElapsed, useParkedAiDraft, type ParkedAiDraft } from '../lib/ai-draft-job';
import { CloseIcon, SparklesIcon } from './icons';
import { PostEditor } from './post-editor';
import { softButton } from './support-parts';

/**
 * En lille boks nederst til højre i admin, når et AI-forslag laves videre
 * efter, editoren er lukket: tiden, mens det laves, og så "Åbn forslaget".
 * Åbn viser editoren igen med jobbet, som fylder den ud, når det er klar.
 */
export function AiDraftStatus() {
  const { t } = useI18n();
  const parked = useParkedAiDraft();
  const [opened, setOpened] = useState<ParkedAiDraft | null>(null);
  const status = useAiDraft(parked?.jobId ?? null);
  const elapsed = useElapsed(parked && status.data?.state !== 'done' ? parked.startedAt : null);

  if (opened) {
    return (
      <PostEditor
        posts={[]}
        day={opened.day}
        time={opened.time}
        idea={opened.idea}
        resume={opened}
        onClose={() => setOpened(null)}
      />
    );
  }
  if (!parked) return null;

  const done = status.data?.state === 'done';
  const failed =
    status.data?.state === 'failed' || hasStatus(status.error, 404);
  return (
    <div
      role="status"
      className="fixed right-4 bottom-4 z-40 flex items-center gap-3 rounded-box border border-base-300 bg-base-200 py-3 pr-3 pl-4 shadow-[0_18px_40px_-16px_var(--sv-shadow)]"
    >
      <SparklesIcon className="size-5 shrink-0" />
      <span className="text-[15px]">
        <span className={`font-medium ${done || failed ? '' : 'skeleton skeleton-text'}`}>
          {t(done ? 'social.ai.bg.done' : failed ? 'social.ai.bg.failed' : 'social.ai.bg.working')}
        </span>
        {!done && !failed && <span className="sv-muted ml-2 tabular-nums">{elapsed}</span>}
      </span>
      <button
        type="button"
        className={`${done ? 'btn btn-primary' : softButton} btn-sm`}
        onClick={() => setOpened(parked)}
      >
        {t('social.ai.bg.open')}
      </button>
      {failed && (
        <button type="button" className="btn btn-ghost btn-sm btn-square" aria-label={t('social.ai.bg.dismiss')} onClick={clearAiDraft}>
          <CloseIcon className="size-4" />
        </button>
      )}
    </div>
  );
}
