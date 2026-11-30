import { useBookAccess, useBooks, useChangeBookAccess } from '@storvify/api-client';
import { InviteByEmailSchema, type BookAccess } from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { CheckIcon, CopyIcon, InfoIcon, MailIcon, XIcon } from '../../components/icons';
import { FormError } from '../../components/ui/form-error';
import { useI18n } from '../../i18n/i18n';

// "Inviter familie" (docs/DOMAIN.md, "Adgang til en bog"): skaberen ser, hvem
// der kan læse og lytte til bogen, inviterer på mail eller med et delelink og
// fjerner adgang igen. Modtagere ser først bogen, når den er færdig.
export function Family() {
  const { t } = useI18n();
  const { data: books, isPending } = useBooks();
  const own = (books ?? []).filter((book) => book.role === 'creator');
  // "Administrer adgang" i Del-modalen åbner siden på bogen (?book=).
  const [params] = useSearchParams();
  const [chosen, setChosen] = useState<string | null>(params.get('book'));
  const bookId = own.find((book) => book.id === chosen)?.id ?? own[0]?.id ?? null;

  return (
    <div className="flex max-w-[640px] flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="sv-display text-34 leading-tight md:text-5xl">{t('account.family')}</h1>
        <p className="sv-muted text-17">{t('family.lead')}</p>
      </div>
      {isPending ? null : bookId === null ? (
        <p className="text-17">{t('family.noBooks')}</p>
      ) : (
        <>
          {own.length > 1 && (
            <label className="flex flex-col gap-2">
              <span className="text-15 font-bold">{t('family.book')}</span>
              <select
                value={bookId}
                onChange={(event) => setChosen(event.target.value)}
                className="select select-lg w-full text-17"
              >
                {own.map((book) => (
                  <option key={book.id} value={book.id}>
                    {book.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <BookFamily key={bookId} bookId={bookId} />
        </>
      )}
    </div>
  );
}

function BookFamily({ bookId }: { bookId: string }) {
  const { t } = useI18n();
  const { data: access, isPending, isError } = useBookAccess(bookId);
  if (isPending) return null;
  if (isError) return <FormError>{t('family.error')}</FormError>;
  return (
    <>
      <p className="flex gap-3 rounded-[18px] bg-base-200 px-5 py-4 text-base">
        <InfoIcon className="mt-0.5 size-5 shrink-0" />
        <span>{t('family.whenReady')}</span>
      </p>
      <People bookId={bookId} access={access} />
      <InviteByMail bookId={bookId} access={access} />
      <ShareLink bookId={bookId} access={access} />
    </>
  );
}

const row = 'flex min-h-14 items-center justify-between gap-3 border-b border-base-300 py-2 last:border-b-0';

function People({ bookId, access }: { bookId: string; access: BookAccess }) {
  const { t } = useI18n();
  const { remove } = useChangeBookAccess(bookId);
  const [confirm, setConfirm] = useState<string | null>(null);
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-19 font-bold">{t('family.people')}</h2>
      {access.people.length === 0 ? (
        <p className="sv-muted text-15">{t('family.nobody')}</p>
      ) : (
        <ul className="flex flex-col">
          {access.people.map((person) => (
            <li key={person.userId} className={row}>
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-bold">{person.name ?? person.email ?? t('family.someone')}</span>
                {person.giftBuyer && <span className="sv-muted text-13">{t('family.giftBuyer')}</span>}
              </span>
              {confirm === person.userId ? (
                <span className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(person.userId, { onSettled: () => setConfirm(null) })}
                    className="btn btn-error btn-sm h-10 rounded-full px-4 font-bold"
                  >
                    {t('family.removeConfirm')}
                  </button>
                  <button type="button" onClick={() => setConfirm(null)} className="btn btn-ghost btn-sm h-10 rounded-full px-4">
                    {t('family.cancel')}
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirm(person.userId)}
                  className="btn btn-ghost btn-sm h-10 shrink-0 rounded-full px-4 font-bold"
                >
                  {t('family.remove')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {remove.isError && <FormError>{t('family.error')}</FormError>}
    </section>
  );
}

function InviteByMail({ bookId, access }: { bookId: string; access: BookAccess }) {
  const { t } = useI18n();
  const { inviteByEmail, revoke } = useChangeBookAccess(bookId);
  const [email, setEmail] = useState('');
  const [invalid, setInvalid] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = InviteByEmailSchema.safeParse({ email });
    setInvalid(!parsed.success);
    if (parsed.success) inviteByEmail.mutate(parsed.data, { onSuccess: () => setEmail('') });
  };

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-19 font-bold">{t('family.byMail')}</h2>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3 sm:flex-row">
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder={t('family.emailPlaceholder')}
          aria-label={t('family.email')}
          className="input input-lg w-full text-17"
        />
        <button
          type="submit"
          disabled={inviteByEmail.isPending}
          className="btn btn-primary h-14 shrink-0 rounded-full px-7 text-17 font-bold"
        >
          {inviteByEmail.isPending ? <span className="loading loading-spinner loading-sm" /> : <MailIcon className="size-5" />}
          {t('family.send')}
        </button>
      </form>
      {invalid && <FormError>{t('family.invalidEmail')}</FormError>}
      {inviteByEmail.isError && <FormError>{t('family.sendError')}</FormError>}
      {access.invites.length > 0 && (
        <ul className="flex flex-col">
          {access.invites.map((invite) => (
            <li key={invite.id} className={row}>
              <span className="flex min-w-0 flex-col">
                <span className="truncate">{invite.email}</span>
                <span className="sv-muted text-13">{t('family.waiting')}</span>
              </span>
              <button
                type="button"
                disabled={revoke.isPending}
                onClick={() => revoke.mutate(invite.id)}
                aria-label={t('family.withdraw', { email: invite.email })}
                className="btn btn-ghost btn-sm h-10 shrink-0 rounded-full px-3"
              >
                <XIcon className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ShareLink({ bookId, access }: { bookId: string; access: BookAccess }) {
  const { t } = useI18n();
  const { createLink, revoke } = useChangeBookAccess(bookId);
  const [copied, setCopied] = useState(false);
  const url = access.link ? `${window.location.origin}/invite/${access.link.token}` : null;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-19 font-bold">{t('family.link')}</h2>
      <p className="sv-muted text-15">{t('family.linkLead')}</p>
      {url ? (
        <>
          <code className="rounded-[14px] bg-base-200 px-4 py-3 text-15 break-all">{url}</code>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() =>
                navigator.clipboard.writeText(url).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                })
              }
              className="btn btn-primary h-14 rounded-full px-7 text-17 font-bold"
            >
              {copied ? <CheckIcon className="size-5" /> : <CopyIcon className="size-5" />}
              {t(copied ? 'family.copied' : 'family.copy')}
            </button>
            <button
              type="button"
              disabled={revoke.isPending}
              onClick={() => revoke.mutate(access.link!.id)}
              className="btn border-0 bg-base-200 hover:bg-base-300 h-14 rounded-full px-7 text-17 font-bold"
            >
              {t('family.closeLink')}
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          disabled={createLink.isPending}
          onClick={() => createLink.mutate()}
          className="btn border-0 bg-base-200 hover:bg-base-300 h-14 self-start rounded-full px-7 text-17 font-bold"
        >
          {t('family.createLink')}
        </button>
      )}
      {(createLink.isError || revoke.isError) && <FormError>{t('family.error')}</FormError>}
    </section>
  );
}
