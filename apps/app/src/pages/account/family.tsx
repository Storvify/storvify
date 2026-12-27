import { useBookAccess, useBooks } from '@storvify/api-client';
import { ownsBook, type Book } from '@storvify/shared';
import { useState } from 'react';
import { CoverBook } from '../../components/book/book-cover';
import { ShareBookDialog } from '../../components/book/share-book-dialog';
import { FormError } from '../../components/ui/form-error';
import { Spaced } from '../../components/ui/spaced';
import { useI18n } from '../../i18n/i18n';

// "Inviter familie" (docs/DOMAIN.md, "Adgang til en bog"): ejerens bøger, og
// hvor mange der har adgang til dem. Al redigering sker i modalen "Del bog".
export function Family() {
  const { t } = useI18n();
  const { data: books, isPending, isError } = useBooks();
  const own = (books ?? []).filter(ownsBook);
  const [sharing, setSharing] = useState<Book | null>(null);

  return (
    <div className="flex max-w-[640px] flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="sv-display text-34 leading-tight md:text-5xl">{t('account.family')}</h1>
        <p className="sv-muted text-17">{t('family.lead')}</p>
      </div>
      {isPending ? null : isError ? (
        <FormError>{t('family.error')}</FormError>
      ) : own.length === 0 ? (
        <p className="text-17">{t('family.noBooks')}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {own.map((book) => (
            <BookRow key={book.id} book={book} onShare={() => setSharing(book)} />
          ))}
        </ul>
      )}
      {sharing && <ShareBookDialog id={sharing.id} title={sharing.title} onClose={() => setSharing(null)} />}
    </div>
  );
}

function BookRow({ book, onShare }: { book: Book; onShare: () => void }) {
  const { t } = useI18n();
  const { data: access } = useBookAccess(book.id);
  const people = access?.people.length ?? 0;
  const waiting = access?.invites.length ?? 0;
  return (
    <li className="flex flex-wrap items-center gap-4 rounded-box bg-base-200 p-4 sm:flex-nowrap sm:gap-5 sm:p-5">
      <div className="shrink-0 [zoom:0.32]">
        <CoverBook title={book.title} cover={book.coverColor} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 className="text-19 font-bold leading-tight [overflow-wrap:anywhere]">{book.title}</h2>
        {access && (
          <p className="sv-muted text-15">
            {people + waiting === 0 ? (
              t('family.notShared')
            ) : (
              <Spaced>
                {people > 0 && t('family.access', { count: people })}
                {waiting > 0 && t('family.pending', { count: waiting })}
              </Spaced>
            )}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onShare}
        aria-label={t('share.title', { title: book.title })}
        className="btn btn-primary h-12 w-full rounded-full px-6 text-17 font-bold sm:w-auto"
      >
        {t('family.share')}
      </button>
    </li>
  );
}
