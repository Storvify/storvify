import type { AdminPost } from '@storvify/shared';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/i18n';
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon, StarIcon } from './icons';
import { Spaced } from './spaced';
import { badgeClass, softButton } from './support-parts';

type Actions = {
  // "2/5" i listen over udkast.
  position: string;
  blocked: boolean;
  busy: boolean;
  onApprove: () => void;
  onEdit: () => void;
  onReject: () => void;
  // "Mere af det her" (PostFeedback), så AI'en laver flere som det.
  liked: boolean;
  onLike: () => void;
  onPrev: (() => void) | null;
  onNext: (() => void) | null;
};

/**
 * Et udkast i stort, som fotoet i biblioteket: medie, fuld tekst og knapperne
 * fra listen. posts er udgaverne i opslagets gruppe, dansk først. Esc lukker
 * (dialogens egen); tastaturet til pilene og a/e/x ligger i listen udenom.
 */
export function PostViewer({ posts, onClose, ...actions }: Actions & { posts: AdminPost[]; onClose: () => void }) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} className="modal" aria-label={t('social.viewPost')} onClose={onClose}>
      <div className="modal-box sv-zoom-in relative flex max-h-[90vh] w-[min(64rem,94vw)] max-w-none flex-col overflow-hidden p-0 md:flex-row">
        {/* Ny nøgle pr. opslag, så udgave og billede starter forfra. */}
        <ViewerBody key={posts[0]!.id} posts={posts} {...actions} onClose={() => dialog.current?.close()} />
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('photos.close')}</button>
      </form>
    </dialog>
  );
}

function ViewerBody({
  posts,
  position,
  blocked,
  busy,
  onApprove,
  onEdit,
  onReject,
  liked,
  onLike,
  onPrev,
  onNext,
  onClose,
}: Actions & { posts: AdminPost[]; onClose: () => void }) {
  const { t, locale } = useI18n();
  const [shown, setShown] = useState(0);
  const [slide, setSlide] = useState(0);
  const post = posts[Math.min(shown, posts.length - 1)]!;
  // En karrusel har flere billeder; ellers er det mediet selv.
  const urls = post.carouselUrls ?? [post.mediaUrl];
  const at = new Date(post.scheduledAt);
  const when = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(at);

  return (
    <>
      <div className="relative grid min-h-64 flex-1 place-items-center bg-black md:min-h-[min(80vh,40rem)]">
        {post.mediaType === 'video' ? (
          <video
            key={post.mediaUrl}
            src={post.mediaUrl}
            controls
            autoPlay
            muted
            loop
            playsInline
            className="max-h-[50vh] w-full object-contain md:max-h-[90vh]"
          />
        ) : (
          <img
            src={urls[Math.min(slide, urls.length - 1)]}
            alt=""
            className="max-h-[50vh] w-full object-contain md:max-h-[90vh]"
          />
        )}
        {urls.length > 1 && (
          <>
            <span className="absolute top-3 left-3 rounded-full bg-black/60 px-2 py-0.5 text-[12px] font-medium text-white tabular-nums">
              {Math.min(slide, urls.length - 1) + 1}/{urls.length}
            </span>
            {slide > 0 && (
              <SlideButton side="left" label={t('social.prevSlide')} onClick={() => setSlide(slide - 1)} />
            )}
            {slide < urls.length - 1 && (
              <SlideButton side="right" label={t('social.nextSlide')} onClick={() => setSlide(slide + 1)} />
            )}
          </>
        )}
      </div>

      <div className="flex w-full flex-col md:w-96 md:shrink-0">
        <div className="flex items-center gap-1 border-b border-base-300 px-4 py-3">
          <span className="sv-muted mr-auto text-[13px] tabular-nums">{position}</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-square"
            aria-label={t('social.prevPost')}
            title={t('social.prevPost')}
            disabled={!onPrev}
            onClick={() => onPrev?.()}
          >
            <ChevronLeftIcon className="size-4" />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-square"
            aria-label={t('social.nextPost')}
            title={t('social.nextPost')}
            disabled={!onNext}
            onClick={() => onNext?.()}
          >
            <ChevronRightIcon className="size-4" />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-square"
            aria-label={t('photos.close')}
            onClick={onClose}
          >
            <CloseIcon className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
          <p className="font-bold first-letter:uppercase">{when}</p>
          <p className="flex flex-wrap items-center gap-2 text-[14px]">
            <Spaced className="sv-muted">{post.platforms.map((p) => t(`social.platform.${p}`))}</Spaced>
            {post.bookTitle && <span className={`${badgeClass} bg-base-300`}>{post.bookTitle}</span>}
          </p>
          {/* Dansk og engelsk udgave af samme opslag. */}
          {posts.length > 1 && (
            <div role="radiogroup" aria-label={t('social.previewProfile')} className="flex gap-1">
              {posts.map((variant, index) => (
                <button
                  key={variant.id}
                  type="button"
                  role="radio"
                  aria-checked={variant.id === post.id}
                  className={`${badgeClass} ${variant.id === post.id ? 'bg-primary/15 font-medium' : 'bg-base-300'}`}
                  onClick={() => {
                    setShown(index);
                    setSlide(0);
                  }}
                >
                  {t(`social.profile.${variant.profile}`)}
                </button>
              ))}
            </div>
          )}
          {posts.length === 1 && (
            <span className={`${badgeClass} bg-base-300`}>{t(`social.profile.${post.profile}`)}</span>
          )}
          <p className="text-[15px] break-words whitespace-pre-line">{post.caption}</p>
        </div>

        <div className="space-y-2 border-t border-base-300 px-4 py-3">
          {blocked && (
            <p role="alert" className="text-[14px] text-error">
              {t('social.noConsent')}
            </p>
          )}
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={onApprove}>
              <CheckIcon className="size-4" />
              {t('social.approve')}
            </button>
            <button type="button" className={`${softButton} btn-sm`} onClick={onEdit}>
              {t('social.editShort')}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={onReject}>
              <CloseIcon className="size-4" />
              {t('social.reject')}
            </button>
            <button
              type="button"
              className={`btn btn-ghost btn-sm btn-square ml-auto ${liked ? 'text-primary' : ''}`}
              aria-pressed={liked}
              aria-label={liked ? t('social.unlike') : t('social.like')}
              title={liked ? t('social.unlike') : t('social.like')}
              onClick={onLike}
            >
              <StarIcon className={`size-4 ${liked ? 'fill-current' : ''}`} />
            </button>
          </div>
          <p className="sv-muted hidden text-[13px] [@media(hover:hover)]:block">{t('social.viewerKeys')}</p>
        </div>
      </div>
    </>
  );
}

function SlideButton({ side, label, onClick }: { side: 'left' | 'right'; label: string; onClick: () => void }) {
  const Icon = side === 'left' ? ChevronLeftIcon : ChevronRightIcon;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`absolute top-1/2 ${side === 'left' ? 'left-3' : 'right-3'} grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-black`}
    >
      <Icon className="size-4" />
    </button>
  );
}
