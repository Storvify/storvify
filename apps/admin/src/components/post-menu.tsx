import { useDeletePost, useSavePost } from '@storvify/api-client';
import type { AdminPost } from '@storvify/shared';
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useI18n } from '../i18n/i18n';
import { RetryIcon, StarIcon, TrashIcon } from './icons';
import { useToggleLike } from './post-feedback';
import { approvedInput } from './post-groups';
import { MutationError } from './support-parts';

/** Kun et opslag, der ikke ligger hos Meta, kan slettes (api'en tjekker igen). */
const deletable = (post: AdminPost) => post.status !== 'published' && !post.igMediaId && !post.fbPostId;

/**
 * Vores egen højreklik-menu på et opslag: "Mere af det her" på alle (AI'en
 * lærer af det), "Forsøg igen" på et fejlet og "Slet" (med bekræftelse) på
 * alt, der ikke ligger hos Meta. Forsøg igen godkender opslaget igen på
 * samme tidspunkt, så publisheren tager det inden for 5 minutter.
 */
export function usePostMenu(): { open: (post: AdminPost) => (event: MouseEvent) => void; menu: ReactNode } {
  const { t } = useI18n();
  const save = useSavePost();
  const remove = useDeletePost();
  const like = useToggleLike();
  const [at, setAt] = useState<{ post: AdminPost; x: number; y: number } | null>(null);
  const [confirming, setConfirming] = useState<AdminPost | null>(null);

  const open = (post: AdminPost) => (event: MouseEvent) => {
    event.preventDefault();
    save.reset();
    remove.reset();
    setAt({ post, x: event.clientX, y: event.clientY });
  };

  const menu = (
    <>
      {at && (
        <ContextMenu x={at.x} y={at.y} onClose={() => setAt(null)}>
          <MenuItem
            icon={<StarIcon className={`size-4 ${at.post.liked ? 'fill-current' : ''}`} />}
            label={at.post.liked ? t('social.unlike') : t('social.like')}
            onClick={() => like.toggle(at.post)}
          />
          {at.post.status === 'failed' && (
            <MenuItem
              icon={<RetryIcon className="size-4" />}
              label={t('social.retry')}
              onClick={() => save.mutate({ id: at.post.id, input: approvedInput(at.post) })}
            />
          )}
          {deletable(at.post) && (
            <MenuItem
              icon={<TrashIcon className="size-4" />}
              label={t('social.delete')}
              danger
              onClick={() => setConfirming(at.post)}
            />
          )}
        </ContextMenu>
      )}
      {confirming && (
        <ConfirmDelete
          pending={remove.isPending}
          failed={remove.isError}
          onConfirm={() => remove.mutate(confirming.id, { onSuccess: () => setConfirming(null) })}
          onClose={() => setConfirming(null)}
        />
      )}
      <MutationError show={save.isError || like.failed} className="text-[14px]" />
    </>
  );
  return { open, menu };
}

// Menuen står ved musen og flyttes ind, hvis den ellers rammer kanten.
// Klik udenfor, Esc, scroll og et nyt vindue lukker den.
function ContextMenu({ x, y, onClose, children }: { x: number; y: number; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setPos({
      left: Math.min(x, window.innerWidth - el.offsetWidth - 8),
      top: Math.min(y, window.innerHeight - el.offsetHeight - 8),
    });
    el.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
  }, [x, y]);
  useEffect(() => {
    const outside = (event: Event) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', outside, true);
    window.addEventListener('contextmenu', outside, true);
    window.addEventListener('keydown', key);
    window.addEventListener('scroll', onClose, true);
    window.addEventListener('resize', onClose);
    window.addEventListener('blur', onClose);
    return () => {
      window.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('contextmenu', outside, true);
      window.removeEventListener('keydown', key);
      window.removeEventListener('scroll', onClose, true);
      window.removeEventListener('resize', onClose);
      window.removeEventListener('blur', onClose);
    };
  }, [onClose]);
  return (
    <ul
      ref={ref}
      role="menu"
      className="menu fixed z-[60] w-48 rounded-box bg-base-200 p-1.5 shadow-lg"
      style={pos}
      // Menuen lukker, når et punkt er valgt.
      onClick={onClose}
    >
      {children}
    </ul>
  );
}

function MenuItem({ icon, label, danger, onClick }: { icon: ReactNode; label: string; danger?: boolean; onClick: () => void }) {
  return (
    <li role="none">
      <button type="button" role="menuitem" className={`text-[14px] ${danger ? 'text-error' : ''}`} onClick={onClick}>
        {icon}
        {label}
      </button>
    </li>
  );
}

function ConfirmDelete({
  pending,
  failed,
  onConfirm,
  onClose,
}: {
  pending: boolean;
  failed: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} className="modal" aria-labelledby="post-delete-title" onClose={onClose}>
      <div className="modal-box max-w-sm space-y-3">
        <h3 id="post-delete-title" className="text-[17px] font-bold">
          {t('social.deleteTitle')}
        </h3>
        <p className="sv-muted text-[15px]">{t('social.deleteBody')}</p>
        <MutationError show={failed} className="text-[14px]" />
        <div className="modal-action">
          <button type="button" className="btn btn-ghost" onClick={() => dialog.current?.close()}>
            {t('photos.cancel')}
          </button>
          <button type="button" className="btn btn-error" disabled={pending} onClick={onConfirm}>
            {pending && <span className="loading loading-spinner loading-sm" />}
            {t('social.delete')}
          </button>
        </div>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('photos.close')}</button>
      </form>
    </dialog>
  );
}
