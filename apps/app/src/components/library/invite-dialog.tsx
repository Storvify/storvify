import { hasStatus, useAcceptInvite, useInvite } from '@storvify/api-client';
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router';
import type { InvitePreview } from '@storvify/shared';
import { useI18n, type Translate } from '../../i18n/i18n';
import { bookPath } from '../../lib/paths';
import { setPendingInvite } from '../../lib/pending-invite';
import { CoverBook } from '../book/book-cover';
import { CheckIcon } from '../icons';
import { Avatar } from '../ui/avatar';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { FormError } from '../ui/form-error';
import { useStarted } from '../ui/splash-screen';

// Invitationen til at læse en bog (docs/DOMAIN.md, "Adgang til en bog"), oven
// på biblioteket, hvor bogen havner. I midten på desktop og som et ark fra
// bunden på mobil, ligesom de andre dialoger. Vises, når svaret er hentet, og splashen er væk.
export function InviteDialog({ token, onClose }: { token: string; onClose: () => void }) {
  const invite = useInvite(token);
  const started = useStarted();
  // Invitationen vises nu, så RequireProfile skal ikke sende brugeren hertil igen.
  useEffect(() => setPendingInvite(null), []);

  if (invite.isPending || !started) return null;
  return <Dialog token={token} invite={invite.data} unknown={hasStatus(invite.error, 404)} onClose={onClose} />;
}

function Dialog({
  token,
  invite,
  unknown,
  onClose,
}: {
  token: string;
  // undefined, når den ikke kunne hentes.
  invite: InvitePreview | undefined;
  unknown: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const accept = useAcceptInvite(token);
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const drag = useDragToClose(() => ref.current?.close());

  useEffect(() => {
    ref.current?.showModal();
    // Siden åbner den selv, så ellers får "Luk" fokus med synlig ring.
    heading.current?.focus();
  }, []);

  // En bog, der ikke er færdig, kan ikke åbnes endnu og dukker op i biblioteket senere.
  const waiting = accept.isSuccess && !invite?.ready;
  const { title, lead } = waiting ? { title: t('invite.notReady'), lead: t('invite.notReadyLead') } : texts(t, invite, unknown);

  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" aria-labelledby="invite-title" onClose={onClose}>
      <motion.div {...drag.sheet} className="modal-box flex flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-lg sm:p-8">
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        {invite && invite.state !== 'used' && invite.state !== 'closed' && <SharedBook invite={invite} added={waiting} />}
        <div aria-live="polite">
          <h2 ref={heading} tabIndex={-1} id="invite-title" className="outline-none text-22 font-bold leading-tight [overflow-wrap:anywhere]">
            {title}
          </h2>
          {lead && <p className="sv-muted mt-2 leading-relaxed [overflow-wrap:anywhere]">{lead}</p>}
        </div>
        {accept.isError && (
          <div className="mt-4">
            <FormError>{t('invite.acceptError')}</FormError>
          </div>
        )}
        <div className="modal-action mt-6 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => ref.current?.close()} className="btn btn-lg btn-ghost">
            {t('books.menu.close')}
          </button>
          {invite?.state === 'open' && !waiting && (
            <button
              type="button"
              disabled={accept.isPending}
              onClick={() =>
                accept.mutate(undefined, {
                  onSuccess: ({ bookId }) => {
                    if (invite.ready) navigate(bookPath(bookId, 'read'), { replace: true });
                  },
                })
              }
              className="btn btn-lg btn-primary font-bold"
            >
              {accept.isPending && <span className="loading loading-spinner loading-sm" />}
              {t('invite.accept')}
            </button>
          )}
          {/* replace, så tilbage-knappen ikke åbner invitationen igen. */}
          {invite?.state === 'yours' && invite.ready && (
            <Link to={bookPath(invite.bookId, 'read')} replace className="btn btn-lg btn-primary font-bold">
              {t('invite.open')}
            </Link>
          )}
        </div>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('books.menu.close')}</button>
      </form>
    </dialog>
  );
}

// Den delte bog i sin egen farve. Mærket på hjørnet er den, der deler den, og
// et flueben, når bogen er ens egen eller allerede delt.
function SharedBook({ invite, added }: { invite: InvitePreview; added: boolean }) {
  const badge = 'absolute -right-10 bottom-16 size-14 ring-4 ring-base-200';
  return (
    <div aria-hidden className="mb-6 flex justify-center rounded-box bg-base-200 py-7">
      <div className="relative">
        <CoverBook title={invite.title} cover={invite.coverColor} />
        {invite.state !== 'open' || added ? (
          <span className={`${badge} flex items-center justify-center rounded-full bg-primary text-primary-content`}>
            <CheckIcon className="size-7" />
          </span>
        ) : (
          invite.fromName && <Avatar name={invite.fromName} url={null} className={`${badge} text-22`} />
        )}
      </div>
    </div>
  );
}

function texts(t: Translate, invite: InvitePreview | undefined, unknown: boolean): { title: string; lead?: string } {
  if (!invite) return { title: t(unknown ? 'invite.unknown' : 'invite.error') };
  switch (invite.state) {
    case 'open':
      return {
        title: invite.fromName ? t('invite.from', { from: invite.fromName }) : t('invite.fromNoName'),
        lead: t('invite.lead', { title: invite.title }),
      };
    case 'yours':
      return {
        title: t('invite.already'),
        lead: invite.ready ? t('invite.alreadyLead', { title: invite.title }) : t('invite.notReadyLead'),
      };
    case 'own':
      return { title: t('invite.own'), lead: t('invite.ownLead') };
    case 'used':
      return { title: t('invite.used'), lead: t('invite.closedLead') };
    case 'closed':
      return { title: t('invite.closed'), lead: t('invite.closedLead') };
  }
}
