import { useBookAccess, useChangeBookAccess } from '@storvify/api-client';
import { InviteByEmailSchema } from '@storvify/shared';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router';
import { SheetHandle, useDragToClose } from '../ui/drag-to-close';
import { FormError } from '../ui/form-error';
import { useI18n } from '../../i18n/i18n';
import { CheckIcon, MailIcon, SettingsIcon } from '../icons';

// "Del bog" fra bogmenuen og læsesiden (docs/DOMAIN.md, "Adgang til en bog").
// Skaberen inviterer på mail og ser, hvem der har adgang, og hvem der venter.
// At fjerne adgang og dele et link ligger på /family, som modalen linker til.
// I midten på desktop og som et ark fra bunden på mobil, ligesom de andre dialoger.
export function ShareBookDialog({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useDragToClose(() => ref.current?.close());
  const { data: access } = useBookAccess(id);
  const { inviteByEmail } = useChangeBookAccess(id);
  const [email, setEmail] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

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

  const people = access?.people ?? [];
  const waiting = access?.invites ?? [];

  return (
    <dialog ref={ref} className="modal modal-bottom sm:modal-middle" aria-labelledby="share-book-title" onClose={onClose}>
      <motion.div {...drag.sheet} className="modal-box flex flex-col bg-base-100 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-17 sm:max-w-lg sm:p-8">
        {/* Træk ned i håndtaget for at lukke (mobil). */}
        <div {...drag.handle} className="-mx-6 -mt-6 flex justify-center pb-5 pt-4 sm:hidden">
          <SheetHandle />
        </div>
        <h2 id="share-book-title" className="text-22 font-bold leading-tight [overflow-wrap:anywhere]">
          {t('share.title', { title })}
        </h2>
        <p className="sv-muted mt-2 leading-relaxed">{t('share.lead')}</p>

        <form onSubmit={submit} noValidate className="mt-5 flex flex-col gap-3">
          <label className="flex flex-col gap-2">
            <span className="text-15 font-bold">{t('family.email')}</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t('family.emailPlaceholder')}
              className="input input-lg w-full text-17"
            />
          </label>
          {invalid && <FormError>{t('family.invalidEmail')}</FormError>}
          {inviteByEmail.isError && <FormError>{t('family.sendError')}</FormError>}
          {sentTo && (
            <p role="status" className="flex items-center gap-2 font-medium">
              <CheckIcon className="size-5 shrink-0" />
              <span className="[overflow-wrap:anywhere]">{t('share.sent', { email: sentTo })}</span>
            </p>
          )}
          <button
            type="submit"
            disabled={inviteByEmail.isPending}
            className="btn btn-primary btn-lg h-14 rounded-full text-17 font-bold"
          >
            {inviteByEmail.isPending ? <span className="loading loading-spinner loading-sm" /> : <MailIcon className="size-5" />}
            {t('share.send')}
          </button>
        </form>

        {(people.length > 0 || waiting.length > 0) && (
          <section className="mt-6 flex flex-col gap-1 border-t border-base-300 pt-4">
            <h3 className="text-15 font-bold">{t('family.people')}</h3>
            <ul className="flex flex-col">
              {people.map((person) => (
                <li key={person.userId} className="flex min-h-11 items-center justify-between gap-3">
                  <span className="truncate">{person.name ?? person.email ?? t('family.someone')}</span>
                  {person.giftBuyer && <span className="sv-muted shrink-0 text-13">{t('family.giftBuyer')}</span>}
                </li>
              ))}
              {waiting.map((invite) => (
                <li key={invite.id} className="flex min-h-11 items-center justify-between gap-3">
                  <span className="truncate">{invite.email}</span>
                  <span className="sv-muted shrink-0 text-13">{t('family.waiting')}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="modal-action mt-6 flex-col gap-2 sm:flex-row sm:justify-between">
          <Link
            to={`/family?book=${id}`}
            className="btn btn-lg border-0 bg-base-200 font-medium hover:bg-base-300"
          >
            <SettingsIcon className="size-5" />
            {t('share.manage')}
          </Link>
          <button type="button" onClick={() => ref.current?.close()} className="btn btn-lg btn-ghost">
            {t('books.menu.close')}
          </button>
        </div>
      </motion.div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit">{t('books.menu.close')}</button>
      </form>
    </dialog>
  );
}
