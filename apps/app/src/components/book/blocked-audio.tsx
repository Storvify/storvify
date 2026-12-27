import { useResolveBlocked } from '@storvify/api-client';
import type { BlockedAudio, BookAudio } from '@storvify/shared';
import { useState } from 'react';
import { useI18n } from '../../i18n/i18n';
import { FormError } from '../ui/form-error';

/**
 * Et kapitel med et afsnit, der ikke kunne læses op (docs/BOOK_PIPELINE.md,
 * "Oplæsning"). Felterne har forslaget, ellers den nuværende tekst. Som
 * BlockedAudioCard i apps/mobile.
 */
export function BlockedAudioCard({
  bookId,
  chapter,
  blocked,
}: {
  bookId: string;
  chapter: BookAudio['chapters'][number];
  blocked: BlockedAudio;
}) {
  const { t } = useI18n();
  const resolve = useResolveBlocked(bookId);
  const [texts, setTexts] = useState<Record<string, string>>(() =>
    Object.fromEntries(blocked.paragraphs.map((p) => [p.id, p.suggestion ?? p.text])),
  );
  const count = blocked.paragraphs.length;
  const title = t(count === 1 ? 'voicing.blocked.title.one' : 'voicing.blocked.title.other', {
    count,
    chapter: chapter.title,
  });
  const suggested = blocked.paragraphs.every((p) => p.suggestion !== null);
  // Den samme tekst ville blive afvist igen.
  const changed = blocked.paragraphs.every((p) => {
    const text = texts[p.id]!.trim();
    return text !== '' && text !== p.text;
  });

  return (
    <div className="mt-3 rounded-box border border-base-300 bg-base-100 p-4">
      <p className="text-base font-bold">{title}</p>
      <p role="status" className="mt-0.5 text-[15px] leading-snug sv-muted">
        {t(
          blocked.state === 'ask' && !suggested ? 'voicing.blocked.write' : `voicing.blocked.${blocked.state}`,
        )}
      </p>
      {blocked.state !== 'preparing' && (
        <form
          className="mt-3 flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            resolve.mutate({
              chapterId: chapter.chapterId,
              input: {
                action: 'approve',
                paragraphs: blocked.paragraphs.map((p) => ({ id: p.id, text: texts[p.id]! })),
              },
            });
          }}
        >
          {blocked.paragraphs.map((p) => (
            <textarea
              key={p.id}
              aria-label={t('voicing.blocked.field')}
              readOnly={resolve.isPending}
              value={texts[p.id]}
              onChange={(event) => setTexts({ ...texts, [p.id]: event.target.value })}
              className="textarea min-h-[4lh] w-full resize-none rounded-xl text-[17px] leading-relaxed [field-sizing:content]"
            />
          ))}
          {resolve.isError && <FormError>{t('voicing.blocked.error')}</FormError>}
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button
              type="submit"
              disabled={!changed || resolve.isPending}
              className="btn btn-primary min-h-12 rounded-full px-6 text-base font-medium"
            >
              {t('voicing.blocked.approve')}
            </button>
            <button
              type="button"
              disabled={resolve.isPending}
              onClick={() => resolve.mutate({ chapterId: chapter.chapterId, input: { action: 'skip' } })}
              className="btn min-h-12 rounded-full border-0 bg-base-200 px-6 text-base font-medium hover:bg-base-300"
            >
              {t('voicing.blocked.skip')}
            </button>
          </div>
          <p className="text-sm sv-muted">{t('voicing.blocked.skipNote')}</p>
        </form>
      )}
    </div>
  );
}
