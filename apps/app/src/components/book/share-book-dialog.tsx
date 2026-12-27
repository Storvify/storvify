import { useBookAccess, useChangeBookAccess } from '@storvify/api-client';
import { InviteByEmailSchema, type BookAccess } from '@storvify/shared';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { FormError } from '../ui/form-error';
import { useI18n } from '../../i18n/i18n';
import { CheckIcon, CopyIcon, MailIcon, XIcon } from '../icons';
import { HandoverDetails, useHandoverDetails } from '../account/handover-details';
import { HeirSection } from './heir-section';

const softButton = 'btn h-11 shrink-0 rounded-full border-0 bg-base-200 px-5 text-base font-bold hover:bg-base-300';

// "Del bog" fra bogmenuen, læsesiden og /family (docs/DOMAIN.md, "Adgang til
// en bog"). Ejeren inviterer på mail, fjerner dem, der har adgang eller
// venter, og laver eller lukker delelinket. I midten på desktop og som et ark
// fra bunden på mobil, ligesom de andre dialoger.
export function ShareBookDialog({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  const { data: access, isError } = useBookAccess(id);
  const details = useHandoverDetails();
  // Træk ned i håndtaget for at lukke (mobil).
  const handle = (
    <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
      <SheetHandle />
    </div>
  );

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" aria-labelledby="share-book-title" onClose={onClose}>
      <motion.div
        {...drag.sheet}
        className="modal-box flex flex-col gap-6 bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-lg sm:p-8"
      >
        {details.reading && <HandoverDetails handle={handle} onBack={details.back} />}
        <div className={details.reading ? 'hidden' : 'contents'}>
          <div>
            {handle}
            <div className="flex items-start justify-between gap-4">
              <h2 id="share-book-title" className="pt-2 text-22 font-bold leading-tight [overflow-wrap:anywhere]">
                {t('share.title', { title })}
              </h2>
              <button
                type="button"
                onClick={() => ref.current?.close()}
                aria-label={t('books.menu.close')}
                className="btn btn-circle size-11 shrink-0 border-0 bg-base-200 hover:bg-base-300"
              >
                <XIcon className="size-5" />
              </button>
            </div>
          </div>
          <InviteByMail bookId={id} />
          {isError && <FormError>{t('family.error')}</FormError>}
          {access && (
            <>
              <People bookId={id} access={access} />
              <HeirSection bookId={id} access={access} onRead={details.open} />
              <ShareLink bookId={id} access={access} />
            </>
          )}
        </div>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('books.menu.close')}</button>
      </form>
    </dialog>
  );
}

function InviteByMail({ bookId }: { bookId: string }) {
  const { t } = useI18n();
  const { inviteByEmail } = useChangeBookAccess(bookId);
  const [email, setEmail] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = InviteByEmailSchema.safeParse({ email });
    setInvalid(!parsed.success);
    setSentTo(null);
    if (parsed.success)
      inviteByEmail.mutate(parsed.data, {
        onSuccess: () => {
          setSentTo(parsed.data.email);
          setEmail('');
        },
      });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <label htmlFor="share-book-email" className="text-15 font-bold">
        {t('family.email')}
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id="share-book-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder={t('family.emailPlaceholder')}
          className="input input-lg h-14 w-full text-17"
        />
        <button
          type="submit"
          disabled={inviteByEmail.isPending}
          className="btn btn-primary h-14 shrink-0 rounded-full px-7 text-17 font-bold"
        >
          {inviteByEmail.isPending ? <span className="loading loading-spinner loading-sm" /> : <MailIcon className="size-5" />}
          {t('family.send')}
        </button>
      </div>
      {invalid && <FormError>{t('family.invalidEmail')}</FormError>}
      {inviteByEmail.isError && <FormError>{t('family.sendError')}</FormError>}
      {sentTo && (
        <p role="status" className="flex items-center gap-2 font-medium">
          <CheckIcon className="size-5 shrink-0" />
          <span className="[overflow-wrap:anywhere]">{t('share.sent', { email: sentTo })}</span>
        </p>
      )}
    </form>
  );
}

function People({ bookId, access }: { bookId: string; access: BookAccess }) {
  const { t } = useI18n();
  const { remove, revoke } = useChangeBookAccess(bookId);
  const rows = [
    ...access.people.map((person) => ({
      id: person.userId,
      name: person.name ?? person.email ?? t('family.someone'),
      note: person.giftBuyer ? t('family.giftBuyer') : null,
      confirm: t('family.removeConfirm'),
      change: remove,
    })),
    ...access.invites.map((invite) => ({
      id: invite.id,
      name: invite.email,
      note: t('family.waiting'),
      confirm: t('family.inviteRemoveConfirm'),
      change: revoke,
    })),
  ];
  const [asking, setAsking] = useState<string | null>(null);
  if (rows.length === 0) return null;

  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-15 font-bold">{t('family.people')}</h3>
      <ul className="flex flex-col">
        {rows.map((row) => (
          <li key={row.id} className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 py-1.5">
            <span className="flex min-w-0 flex-1 basis-40 flex-col">
              <span className="[overflow-wrap:anywhere]">{row.name}</span>
              {row.note && <span className="sv-muted text-15">{row.note}</span>}
            </span>
            {asking === row.id ? (
              <span className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={row.change.isPending}
                  onClick={() => row.change.mutate(row.id, { onSettled: () => setAsking(null) })}
                  className="btn btn-error h-11 rounded-full px-5 text-base font-bold"
                >
                  {row.confirm}
                </button>
                <button
                  type="button"
                  disabled={row.change.isPending}
                  onClick={() => setAsking(null)}
                  className="btn btn-ghost h-11 rounded-full px-4 text-base"
                >
                  {t('family.cancel')}
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setAsking(row.id)}
                aria-label={t('family.removeFor', { name: row.name })}
                className={softButton}
              >
                {t('family.remove')}
              </button>
            )}
          </li>
        ))}
      </ul>
      {(remove.isError || revoke.isError) && <FormError>{t('family.error')}</FormError>}
    </section>
  );
}

function ShareLink({ bookId, access }: { bookId: string; access: BookAccess }) {
  const { t } = useI18n();
  const { createLink, revoke } = useChangeBookAccess(bookId);
  const [copied, setCopied] = useState(false);
  const link = access.link;
  const url = link && `${window.location.origin}/invite/${link.token}`;
  const button = 'btn h-11 shrink-0 rounded-full border-0 bg-base-300 px-5 text-base font-bold';

  return (
    <section className="flex flex-col gap-4 rounded-box bg-base-200 p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h3 className="text-17 font-bold">{t('family.link')}</h3>
          <p className="sv-muted text-15">{t('family.linkLead')}</p>
        </div>
        {!link && (
          <button type="button" disabled={createLink.isPending} onClick={() => createLink.mutate()} className={button}>
            {t('family.createLink')}
          </button>
        )}
      </div>
      {link && url && (
        <>
          <p className="text-15 break-all select-all">{url}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                navigator.clipboard.writeText(url).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                })
              }
              className={button}
            >
              {copied ? <CheckIcon className="size-5" /> : <CopyIcon className="size-5" />}
              {t(copied ? 'family.copied' : 'family.copy')}
            </button>
            <button
              type="button"
              disabled={revoke.isPending}
              onClick={() => revoke.mutate(link.id)}
              className="btn btn-ghost h-11 rounded-full px-4 text-base"
            >
              {t('family.closeLink')}
            </button>
          </div>
        </>
      )}
      {(createLink.isError || revoke.isError) && <FormError>{t('family.error')}</FormError>}
    </section>
  );
}
