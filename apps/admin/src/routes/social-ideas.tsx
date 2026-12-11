import { useAdminConsents, useChangeContentIdea, useContentIdeas } from '@storvify/api-client';
import { CONTENT_IDEA_MAX, ContentIdeaKindSchema, type AdminContentIdea, type ContentIdeaKind, type ContentIdeaStatus } from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Card } from '../components/card';
import { ArchiveIcon, PlusIcon, RestoreIcon, SparklesIcon } from '../components/icons';
import { PostEditor } from '../components/post-editor';
import { RowsSkeleton } from '../components/skeleton';
import { badgeClass, LoadState, MutationError, softButton } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';
import { paths } from '../lib/paths';
import { SocialHeader } from '../components/social-header';
import { localDay } from '../lib/dates';
import { formatDate } from '../lib/format';

const statusTone: Record<ContentIdeaStatus, string> = {
  new: 'bg-primary/15',
  used: 'bg-success/20',
  archived: 'bg-base-300',
};

// Idébanken: idéer, anmeldelser og citater. De nye kommer med i torsdagens
// AI-udkast, og en idé, et udkast bygger på, bliver markeret som brugt.
// Formularen åbnes med "Ny idé", så listen står øverst.
export function SocialIdeas() {
  const { t, locale } = useI18n();
  const list = useContentIdeas();
  const consents = useAdminConsents();
  const { create, setStatus } = useChangeContentIdea();
  const [kind, setKind] = useState<ContentIdeaKind>('idea');
  const [body, setBody] = useState('');
  const [bookId, setBookId] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [adding, setAdding] = useState(false);
  // Idéen, der laves et opslag om (Lav opslag).
  const [making, setMaking] = useState<AdminContentIdea | null>(null);
  const books = (consents.data?.items ?? []).filter((consent) => !consent.revokedAt);

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate(
      { kind, body: body.trim(), bookId: bookId || null },
      {
        onSuccess: () => {
          setBody('');
          setBookId('');
          setAdding(false);
        },
      },
    );
  }

  const items = (list.data?.items ?? []).filter((idea) => showArchived || idea.status !== 'archived');

  return (
    <div className="space-y-6">
      <SocialHeader
        action={
          !adding && (
            <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
              <PlusIcon className="size-[18px]" />
              {t('ideas.new')}
            </button>
          )
        }
      />
      {adding && (
        <Card title={t('ideas.new')}>
          <form onSubmit={submit} className="space-y-4">
            <div role="group" aria-label={t('ideas.kind')} className="flex flex-wrap gap-2">
              {ContentIdeaKindSchema.options.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={kind === option}
                  onClick={() => setKind(option)}
                  className="h-10 rounded-full bg-base-300/60 px-4 text-[15px] text-base-content/72 transition-colors hover:text-base-content aria-pressed:bg-primary/15 aria-pressed:font-medium aria-pressed:text-base-content"
                >
                  {t(`ideas.kind.${option}`)}
                </button>
              ))}
            </div>
            <label className="block space-y-2">
              <span className="block font-medium">{t('ideas.body')}</span>
              <textarea
                required
                maxLength={CONTENT_IDEA_MAX}
                rows={4}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                className="textarea w-full"
              />
            </label>
            <label className="block space-y-2">
              <span className="block font-medium">{t('social.book')}</span>
              <select value={bookId} onChange={(event) => setBookId(event.target.value)} className="select w-full">
                <option value="">{t('social.noBook')}</option>
                {books.map((consent) => (
                  <option key={consent.id} value={consent.bookId}>
                    {consent.bookTitle}
                  </option>
                ))}
              </select>
              {/* Uden samtykker er listen tom; sig hvorfor, og hvor de registreres. */}
              <span className="sv-muted block text-[14px]">
                {consents.data && books.length === 0 ? (
                  <>
                    {t('ideas.noConsents')}{' '}
                    <Link to={paths.socialConsents} className="link">
                      {t('ideas.toConsents')}
                    </Link>
                  </>
                ) : (
                  t('social.bookHint')
                )}
              </span>
            </label>
            <p className="sv-muted text-[14px]">{t('ideas.hint')}</p>
            <div className="flex items-center justify-end gap-3">
              <MutationError show={create.isError} className="mr-auto" />
              <button type="button" className="btn btn-ghost" onClick={() => setAdding(false)}>
                {t('ideas.cancel')}
              </button>
              <button type="submit" className="btn btn-primary" disabled={!body.trim() || create.isPending}>
                {create.isPending && <span className="loading loading-spinner loading-sm" />}
                {t('ideas.add')}
              </button>
            </div>
          </form>
        </Card>
      )}
      <label className="flex items-center gap-2 text-[15px]">
        <input
          type="checkbox"
          className="checkbox checkbox-sm"
          checked={showArchived}
          onChange={(event) => setShowArchived(event.target.checked)}
        />
        {t('ideas.showArchived')}
      </label>
      <LoadState pending={list.isPending} error={list.error} skeleton={<RowsSkeleton />} />
      {list.data &&
        (items.length === 0 ? (
          <Card>
            <p className="sv-muted py-6 text-center">{t('ideas.empty')}</p>
          </Card>
        ) : (
          <ul className="divide-y divide-base-300 rounded-box border border-base-300 bg-base-200">
            {items.map((idea) => (
              <li key={idea.id} className="flex items-start gap-3 px-5 py-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="flex flex-wrap items-center gap-2 text-[14px]">
                    <span className="font-medium">{t(`ideas.kind.${idea.kind}`)}</span>
                    <span className={`${badgeClass} ${statusTone[idea.status]}`}>{t(`ideas.status.${idea.status}`)}</span>
                    {idea.bookTitle && <span className="sv-muted">{idea.bookTitle}</span>}
                    <span className="sv-muted">{formatDate(idea.createdAt, locale)}</span>
                  </p>
                  <p className="whitespace-pre-line text-[15px]">{idea.body}</p>
                </div>
                {idea.status === 'new' && (
                  <button type="button" className={`${softButton} btn-sm`} onClick={() => setMaking(idea)}>
                    <SparklesIcon className="size-4" />
                    {t('ideas.makePost')}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-circle btn-sm"
                  aria-label={t(idea.status === 'archived' ? 'ideas.restore' : 'ideas.archive')}
                  disabled={setStatus.isPending}
                  onClick={() =>
                    setStatus.mutate({ id: idea.id, input: { status: idea.status === 'archived' ? 'new' : 'archived' } })
                  }
                >
                  {idea.status === 'archived' ? <RestoreIcon className="size-4" /> : <ArchiveIcon className="size-4" />}
                </button>
              </li>
            ))}
          </ul>
        ))}
      {making && (
        <PostEditor
          posts={[]}
          day={localDay(new Date())}
          idea={{ id: making.id, body: making.body }}
          onClose={() => setMaking(null)}
        />
      )}
    </div>
  );
}
