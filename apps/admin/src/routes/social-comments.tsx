import { useHandleComment, usePostComments } from '@storvify/api-client';
import { POST_COMMENT_REPLY_MAX, ACTIVE_COMMENT_STATUSES, type AdminPostComment, type PostCommentStatus } from '@storvify/shared';
import { useState } from 'react';
import { Card } from '../components/card';
import { RowsSkeleton } from '../components/skeleton';
import { Spaced } from '../components/spaced';
import { alertClass, badgeClass, formatDateTime, LoadState, PageHeader } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';

const statusTone: Record<PostCommentStatus, string> = {
  open: 'bg-primary/15',
  sending: 'bg-base-300',
  replied: 'bg-success/20',
  dismissed: 'bg-base-300',
  failed: 'bg-error/15',
};

// Kommentarer på vores opslag. Workeren henter dem hvert kvarter med et
// svarforslag fra Claude; vi retter forslaget og sender, eller lægger
// kommentaren væk. Intet svar sendes uden et tryk her.
export function SocialComments() {
  const { t } = useI18n();
  const list = usePostComments();
  const items = list.data?.items ?? [];
  const active = items.filter((c) => ACTIVE_COMMENT_STATUSES.some((status) => status === c.status));
  const handled = items.filter((c) => !active.includes(c));

  return (
    <div className="space-y-6">
      <PageHeader title={t('social.tab.comments')} lead={t('social.commentsLead')} />
      <LoadState pending={list.isPending} error={list.error} skeleton={<RowsSkeleton />} />
      {list.data && (
        <>
          {active.length === 0 ? (
            <Card>
              <p className="sv-muted py-6 text-center">{t('comments.empty')}</p>
            </Card>
          ) : (
            <ul className="space-y-4">
              {active.map((comment) => (
                <li key={comment.id}>
                  {/* Kommer forslaget, efter siden er åbnet, fyldes feltet med det. */}
                  <CommentCard key={comment.suggestion ?? 'none'} comment={comment} />
                </li>
              ))}
            </ul>
          )}
          {handled.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold">{t('comments.handled')}</h2>
              <ul className="divide-y divide-base-300 rounded-box border border-base-300 bg-base-200">
                {handled.map((comment) => (
                  <li key={comment.id} className="space-y-1 px-5 py-4">
                    <CommentMeta comment={comment} />
                    <p className="whitespace-pre-line text-[15px]">{comment.body}</p>
                    {comment.reply && (
                      <p className="sv-muted whitespace-pre-line border-l-2 border-base-300 pl-3 text-[15px]">
                        {comment.reply}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function CommentMeta({ comment }: { comment: AdminPostComment }) {
  const { t, locale } = useI18n();
  return (
    <p className="flex flex-wrap items-center gap-2 text-[14px]">
      <span className={`${badgeClass} ${statusTone[comment.status]}`}>{t(`comments.status.${comment.status}`)}</span>
      <Spaced className="sv-muted">
        <span className="font-medium text-base-content">{comment.author || t('comments.unknownAuthor')}</span>
        {t(`social.platform.${comment.platform}`)}
        {t(`social.profileName.${comment.profile}`)}
        {formatDateTime(comment.commentedAt, locale)}
      </Spaced>
    </p>
  );
}

function CommentCard({ comment }: { comment: AdminPostComment }) {
  const { t } = useI18n();
  const { reply, dismiss } = useHandleComment();
  const [text, setText] = useState(comment.suggestion ?? '');
  const sending = comment.status === 'sending';
  const busy = reply.isPending || dismiss.isPending;

  return (
    <Card>
      <div className="space-y-3">
        <CommentMeta comment={comment} />
        <p className="sv-muted line-clamp-1 text-[14px]">{t('comments.onPost', { caption: comment.postCaption })}</p>
        <p className="whitespace-pre-line text-[16px]">{comment.body}</p>
        {comment.status === 'failed' && <p className={alertClass}>{t('comments.failed')}</p>}
        {sending ? (
          <p className="sv-muted whitespace-pre-line border-l-2 border-base-300 pl-3 text-[15px]">{comment.reply}</p>
        ) : (
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (text.trim()) reply.mutate({ id: comment.id, text: text.trim() });
            }}
          >
            <label className="block space-y-2">
              <span className="block font-medium">{t('comments.reply')}</span>
              <textarea
                rows={3}
                maxLength={POST_COMMENT_REPLY_MAX}
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder={t('comments.replyPlaceholder')}
                className="textarea w-full"
              />
              <span className="sv-muted block text-[14px]">
                {t(
                  comment.suggestion === null
                    ? 'comments.suggestionPending'
                    : comment.suggestion
                      ? 'comments.suggestionHint'
                      : 'comments.noReplyNeeded',
                )}
              </span>
            </label>
            <div className="flex items-center justify-end gap-3">
              {(reply.isError || dismiss.isError) && <p className="mr-auto text-[14px] text-error">{t('comments.error')}</p>}
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => dismiss.mutate(comment.id)}>
                {t('comments.dismiss')}
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy || !text.trim()}>
                {reply.isPending && <span className="loading loading-spinner loading-sm" />}
                {t('comments.send')}
              </button>
            </div>
          </form>
        )}
      </div>
    </Card>
  );
}
