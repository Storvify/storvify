import { usePostFeedback, useSetPostFeedback } from '@storvify/api-client';
import { POST_FEEDBACK_NOTE_MAX, PostFeedbackReasonSchema, type AdminPost, type PostFeedbackReason } from '@storvify/shared';
import { useState } from 'react';
import { useI18n } from '../i18n/i18n';
import { Card } from './card';
import { CloseIcon, StarIcon } from './icons';
import { Spaced } from './spaced';
import { badgeClass, MutationError, softButton } from './support-parts';

/**
 * Efter et afvist udkast: hvad var galt? Grundene og noten gemmes på opslaget,
 * og ugens AI-udkast lærer af dem. Kan springes over.
 */
export function WhyRejected({ post, onDone }: { post: AdminPost; onDone: () => void }) {
  const { t } = useI18n();
  const feedback = useSetPostFeedback();
  const [reasons, setReasons] = useState<PostFeedbackReason[]>([]);
  const [note, setNote] = useState('');
  const toggle = (reason: PostFeedbackReason) =>
    setReasons((current) => (current.includes(reason) ? current.filter((r) => r !== reason) : [...current, reason]));
  const empty = reasons.length === 0 && !note.trim();

  return (
    <Card title={t('social.why.title')}>
      <div className="space-y-3">
        <p className="sv-muted text-[14px]">{t('social.why.hint')}</p>
        <p className="line-clamp-1 text-[15px]">{post.caption}</p>
        <div className="flex flex-wrap gap-2">
          {PostFeedbackReasonSchema.options.map((reason) => (
            <button
              key={reason}
              type="button"
              aria-pressed={reasons.includes(reason)}
              className={`btn btn-sm border-0 ${reasons.includes(reason) ? 'bg-primary/15 text-primary' : 'bg-base-200'}`}
              onClick={() => toggle(reason)}
            >
              {t(`social.reason.${reason}`)}
            </button>
          ))}
        </div>
        <input
          type="text"
          className="input w-full"
          maxLength={POST_FEEDBACK_NOTE_MAX}
          placeholder={t('social.why.note')}
          aria-label={t('social.why.note')}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        <MutationError show={feedback.isError} />
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={empty || feedback.isPending}
            onClick={() => feedback.mutate({ id: post.id, input: { liked: false, reasons, note: note.trim() } }, { onSuccess: onDone })}
          >
            {t('social.why.save')}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onDone}>
            {t('social.why.skip')}
          </button>
        </div>
      </div>
    </Card>
  );
}

/** "Mere af det her" til og fra. Grundene og noten bevares. */
export function useToggleLike() {
  const feedback = useSetPostFeedback();
  const toggle = (post: AdminPost) =>
    feedback.mutate({ id: post.id, input: { liked: !post.liked, reasons: post.feedbackReasons, note: post.feedbackNote } });
  return { toggle, pending: feedback.isPending, failed: feedback.isError };
}

/** Det, AI'en har lært: vores smag, som ugens udkast får med. Vises kun, når der er noget. */
export function TasteCard() {
  const { t } = useI18n();
  const list = usePostFeedback();
  const feedback = useSetPostFeedback();
  const items = list.data?.items ?? [];
  if (items.length === 0) return null;

  return (
    <Card title={t('social.taste.title')}>
      <p className="sv-muted mb-3 text-[14px]">{t('social.taste.hint')}</p>
      <ul className="divide-y divide-base-300">
        {items.map((post) => (
          <li key={post.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="flex flex-wrap items-center gap-2 text-[14px]">
                {post.liked ? (
                  <span className={`${badgeClass} bg-primary/15 font-medium`}>
                    <StarIcon className="size-3.5" />
                    {t('social.taste.liked')}
                  </span>
                ) : (
                  <span className={`${badgeClass} bg-base-300 font-medium`}>{t('social.taste.disliked')}</span>
                )}
                <Spaced className="sv-muted">{post.feedbackReasons.map((reason) => t(`social.reason.${reason}`))}</Spaced>
              </p>
              {post.feedbackNote && <p className="text-[15px]">{post.feedbackNote}</p>}
              <p className="sv-muted line-clamp-1 text-[14px]">{post.caption}</p>
            </div>
            <button
              type="button"
              className={`${softButton} btn-sm btn-square`}
              aria-label={t('social.taste.remove')}
              title={t('social.taste.remove')}
              disabled={feedback.isPending}
              onClick={() => feedback.mutate({ id: post.id, input: { liked: false, reasons: [], note: '' } })}
            >
              <CloseIcon className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <MutationError show={feedback.isError} />
    </Card>
  );
}
