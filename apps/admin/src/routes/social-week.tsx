import { hasStatus, useGenerateDrafts, useRejectPost, useSavePost, useSwapPhoto } from '@storvify/api-client';
import {
  POST_SLOTS,
  PostProfileSchema,
  PostSlotSchema,
  WEEKLY_POST_TARGET,
  postSlotOf,
  type AdminPost,
  type PostProfile,
} from '@storvify/shared';
import { useEffect, useState } from 'react';
import { Card } from '../components/card';
import { CheckIcon, CloseIcon, MoonIcon, PlusIcon, SparklesIcon, SunIcon, VideoIcon, WarningIcon } from '../components/icons';
import { PostEditor } from '../components/post-editor';
import { usePostMenu } from '../components/post-menu';
import { PostViewer } from '../components/post-viewer';
import { TasteCard, useToggleLike, WhyRejected } from '../components/post-feedback';
import { approvedInput, groupPosts, profilesOf, siblingsOf } from '../components/post-groups';
import { RowsSkeleton } from '../components/skeleton';
import { badgeClass, LoadState, MutationError, softButton } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';
import { draftsToApprove, SocialHeader, useWeekPosts } from '../components/social-header';
import { localDay, weekNumber } from '../lib/dates';
import { Spaced } from '../components/spaced';

/** Tæller med i ugens mål. */
const counts = (post: AdminPost) => post.status === 'approved' || post.status === 'published';

// Denne uge: det, der kræver handling. Udkast at godkende (med tastaturet),
// fejlede opslag, og om denne og næste uge når målet, med de ledige tidsrum.
export function SocialWeek() {
  const { t, locale } = useI18n();
  const draftsNow = useGenerateDrafts();
  const { monday, list } = useWeekPosts();
  const save = useSavePost();
  const reject = useRejectPost();
  const swap = useSwapPhoto();
  const postMenu = usePostMenu();
  const [selected, setSelected] = useState(0);
  const [editing, setEditing] = useState<{ posts: AdminPost[]; day: string; time?: string } | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  // Det valgte udkast i stort (PostViewer).
  const [viewing, setViewing] = useState(false);
  // Det senest afviste udkast: hvad var galt? (WhyRejected).
  const [why, setWhy] = useState<AdminPost | null>(null);
  const like = useToggleLike();

  const now = new Date();
  const items = list.data?.items ?? [];
  // Udkast vises pr. opslag (begge udgaver godkendes sammen); fejl pr. udgave.
  const profiles = profilesOf(items);
  const drafts = draftsToApprove(items, now);
  const failed = items.filter((post) => post.status === 'failed');
  const edit = (post: AdminPost) => setEditing({ posts: siblingsOf(items, post), day: localDay(new Date(post.scheduledAt)) });
  const currentIndex = Math.min(selected, drafts.length - 1);
  const current = drafts[currentIndex];
  const busy = save.isPending || reject.isPending;

  // Api'en godkender den anden udgave med.
  function approve(post: AdminPost) {
    setBlocked(null);
    save.mutate(
      { id: post.id, input: approvedInput(post) },
      {
        // En bog uden samtykke kan ikke godkendes. Udkastet bliver stående.
        onError: (error) => {
          if (hasStatus(error, 409)) setBlocked(post.id);
        },
      },
    );
  }

  function rejectPost(id: string) {
    reject.mutate(id, { onSuccess: setWhy });
  }

  // j/k eller pilene flytter, a godkender, e retter, x afviser. Ikke mens
  // editoren er åben, eller man skriver i et felt. I modalen skifter venstre
  // og højre pil også opslag, og e lukker den, før editoren åbner.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (editing || !current || busy || event.metaKey || event.ctrlKey || event.altKey) return;
      if ((event.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return;
      const key = event.key.toLowerCase();
      const next = key === 'j' || key === 'arrowdown' || (viewing && key === 'arrowright');
      const prev = key === 'k' || key === 'arrowup' || (viewing && key === 'arrowleft');
      if (next) setSelected((i) => Math.min(i + 1, drafts.length - 1));
      else if (prev) setSelected((i) => Math.max(i - 1, 0));
      else if (key === 'a') approve(current);
      else if (key === 'e') {
        setViewing(false);
        edit(current);
      }
      else if (key === 'x') rejectPost(current.id);
      else return;
      event.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const dayFormat = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' });
  const timeFormat = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' });
  const weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const today = localDay(now);

  // Målet for denne og næste uge, og de tidsrum fra i dag, der står tomme.
  const weeks = [0, 7].map((offset) => {
    const start = new Date(monday);
    start.setDate(monday.getDate() + offset);
    const days = Array.from({ length: 7 }, (_, i) => {
      const day = new Date(start);
      day.setDate(start.getDate() + i);
      return day;
    });
    const inWeek = items.filter((post) => days.some((day) => localDay(day) === localDay(new Date(post.scheduledAt))));
    // Hvert tidsrum i ugen: forbi, optaget eller ledigt. En gruppe (dansk og
    // engelsk) optager ét tidsrum.
    const grid = days.map((day) => ({
      day,
      slots: PostSlotSchema.options.map((slot) => {
        const past = localDay(day) < today;
        const taken = groupPosts(inWeek).some(
          (post) =>
            post.status !== 'rejected' &&
            localDay(new Date(post.scheduledAt)) === localDay(day) &&
            postSlotOf(new Date(post.scheduledAt)) === slot,
        );
        return { slot, state: past ? 'past' : taken ? 'taken' : 'free' } as const;
      }),
    }));
    const free = grid.flatMap(({ slots }) => slots).filter(({ state }) => state === 'free').length;
    const done = (profile: PostProfile) => inWeek.filter((post) => post.profile === profile && counts(post)).length;
    return { start, done: { da: done('da'), en: done('en') } satisfies Record<PostProfile, number>, grid, free };
  });

  return (
    <div className="space-y-6">
      <SocialHeader
        action={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={softButton}
              disabled={draftsNow.isPending || draftsNow.isSuccess}
              onClick={() => draftsNow.mutate()}
            >
              {draftsNow.isPending ? <span className="loading loading-spinner loading-sm" /> : <SparklesIcon className="size-[18px]" />}
              {t('social.draftsNow')}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setEditing({ posts: [], day: today })}>
              <PlusIcon className="size-[18px]" />
              {t('social.new')}
            </button>
          </div>
        }
      />
      {draftsNow.isSuccess && <p className="text-[15px]">{t('social.draftsQueued')}</p>}
      <MutationError show={draftsNow.isError} />
      <LoadState pending={list.isPending} error={list.error} skeleton={<RowsSkeleton />} />
      {list.data && (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {weeks.map(({ start, done, grid, free }) => (
              <Card key={start.toISOString()} title={t('social.week', { week: weekNumber(start) })}>
                {/* Hver profil har sit eget mål. */}
                <div className="space-y-3">
                  {PostProfileSchema.options.map((profile) => (
                    <div key={profile} className="space-y-1">
                      <p className="flex justify-between text-[15px]">
                        <span>{t(`social.profileName.${profile}`)}</span>
                        <span className="tabular-nums">
                          {t('social.goalOf', { done: done[profile], target: WEEKLY_POST_TARGET })}
                        </span>
                      </p>
                      <progress
                        aria-label={t(`social.profileName.${profile}`)}
                        className={`progress w-full ${done[profile] >= WEEKLY_POST_TARGET ? 'progress-success' : 'progress-primary'}`}
                        value={Math.min(done[profile], WEEKLY_POST_TARGET)}
                        max={WEEKLY_POST_TARGET}
                      />
                    </div>
                  ))}
                </div>
                {Math.min(done.da, done.en) < WEEKLY_POST_TARGET && free > 0 && (
                  <div className="mt-5 space-y-2">
                    <p className="sv-muted text-[14px]">{t('social.freeSlots')}</p>
                    {/* Ugen som en strimmel: én kolonne pr. dag, morgen øverst og aften nederst. */}
                    <div className="grid grid-cols-7 gap-1.5">
                      {grid.map(({ day, slots }) => (
                        <div key={localDay(day)} className={`space-y-1.5 ${localDay(day) < today ? 'opacity-40' : ''}`}>
                          <p className="text-center leading-tight">
                            <span className="sv-muted block text-[12px]">{weekdayFormat.format(day)}</span>
                            <span className={`block text-[15px] font-bold ${localDay(day) === today ? 'text-primary' : ''}`}>
                              {day.getDate()}
                            </span>
                          </p>
                          {slots.map(({ slot, state }) => {
                            const Icon = slot === 'morning' ? SunIcon : MoonIcon;
                            const label = `${dayFormat.format(day)}, ${t(`social.slot.${slot}`)}`;
                            return state === 'free' ? (
                              <button
                                key={slot}
                                type="button"
                                title={label}
                                aria-label={label}
                                className="group grid h-10 w-full place-items-center rounded-lg bg-base-300 transition-colors hover:bg-primary/25"
                                // Aftenen starter ved tidsrummets begyndelse; morgenen kl. 07.00.
                                onClick={() =>
                                  setEditing({ posts: [], day: localDay(day), time: slot === 'evening' ? POST_SLOTS[1].from : undefined })
                                }
                              >
                                <Icon className="sv-muted size-4 group-hover:hidden" />
                                <PlusIcon className="hidden size-4 text-primary group-hover:block" />
                              </button>
                            ) : (
                              <span
                                key={slot}
                                title={label}
                                className={`grid h-10 place-items-center rounded-lg ${state === 'taken' ? 'bg-primary/15 text-primary' : 'bg-base-300'}`}
                              >
                                {state === 'taken' && <CheckIcon className="size-4" />}
                              </span>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            ))}
          </div>

          {failed.length > 0 && (
            <Card title={t('social.failedTitle', { count: failed.length })}>
              <ul className="space-y-2">
                {failed.map((post) => (
                  <li key={post.id}>
                    <button
                      type="button"
                      className="flex w-full gap-3 rounded-xl bg-error/10 p-3 text-left"
                      onClick={() => edit(post)}
                      onContextMenu={postMenu.open(post)}
                    >
                      <WarningIcon className="mt-0.5 size-5 shrink-0" />
                      <span className="min-w-0 space-y-1">
                        <span className="block font-medium">
                          {dayFormat.format(new Date(post.scheduledAt))} {timeFormat.format(new Date(post.scheduledAt))}
                        </span>
                        <span className="sv-muted block text-[14px]">{post.lastError}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {postMenu.menu}
            </Card>
          )}

          {why && <WhyRejected key={why.id} post={why} onDone={() => setWhy(null)} />}

          <Card title={t('social.toApprove', { count: drafts.length })}>
            {drafts.length === 0 ? (
              <p className="sv-muted py-6 text-center">{t('social.noDrafts')}</p>
            ) : (
              <>
                {/* Kun med mus og tastatur; på en telefon er der ingen taster. */}
                <p className="sv-muted mb-4 hidden text-[14px] [@media(hover:hover)]:block">{t('social.keys')}</p>
                <ul className="space-y-2">
                  {drafts.map((post, index) => {
                    const at = new Date(post.scheduledAt);
                    const active = post.id === current?.id;
                    return (
                      <li
                        key={post.id}
                        aria-current={active || undefined}
                        // Et klik åbner opslaget i stort; knapperne til højre gør ikke.
                        onClick={() => {
                          setSelected(index);
                          setViewing(true);
                        }}
                        // På en telefon står knapperne under opslaget, så teksten får bredden.
                        className={`flex cursor-pointer flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-start sm:gap-4 ${active ? 'border-selected bg-base-100' : 'border-transparent'}`}
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-4">
                        {post.mediaType === 'video' ? (
                          <span className="grid size-20 shrink-0 place-items-center rounded-lg bg-base-300">
                            <VideoIcon className="sv-muted size-6" />
                          </span>
                        ) : (
                          <img src={post.mediaUrl} alt="" className="size-20 shrink-0 rounded-lg bg-base-300 object-cover" />
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="flex flex-wrap items-center gap-2 text-[14px]">
                            <span className="font-bold">
                              {dayFormat.format(at)} {timeFormat.format(at)}
                            </span>
                            <Spaced className="sv-muted">{post.platforms.map((p) => t(`social.platform.${p}`))}</Spaced>
                            {(profiles.get(post.id) ?? [post.profile]).map((profile) => (
                              <span key={profile} className={`${badgeClass} bg-base-300`}>
                                {t(`social.profile.${profile}`)}
                              </span>
                            ))}
                            {post.bookTitle && <span className={`${badgeClass} bg-base-300`}>{post.bookTitle}</span>}
                          </p>
                          <p className="line-clamp-3 text-[15px]">{post.caption}</p>
                          {blocked === post.id && (
                            <p role="alert" className="text-[14px] text-error">
                              {t('social.noConsent')}
                            </p>
                          )}
                        </div>
                        </div>
                        <div className="flex flex-wrap gap-2 sm:shrink-0" onClick={(event) => event.stopPropagation()}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm flex-1 sm:flex-none"
                            disabled={busy}
                            onClick={() => approve(post)}
                          >
                            <CheckIcon className="size-4" />
                            {t('social.approve')}
                          </button>
                          <button
                            type="button"
                            className={`${softButton} btn-sm flex-1 sm:flex-none`}
                            onClick={() => edit(post)}
                          >
                            {t('social.editShort')}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            aria-label={t('social.reject')}
                            disabled={busy}
                            onClick={() => rejectPost(post.id)}
                          >
                            <CloseIcon className="size-4" />
                          </button>
                          {post.uneditedMediaUrl && post.status !== 'published' && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={swap.isPending}
                              onClick={() => swap.mutate(post.id)}
                            >
                              {t('photos.swap')}
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </Card>

          <MutationError show={like.failed} />
          <TasteCard />
        </>
      )}
      {viewing && current && (
        <PostViewer
          posts={siblingsOf(items, current)}
          position={`${currentIndex + 1}/${drafts.length}`}
          blocked={blocked === current.id}
          busy={busy}
          onApprove={() => approve(current)}
          onEdit={() => {
            setViewing(false);
            edit(current);
          }}
          onReject={() => rejectPost(current.id)}
          liked={current.liked}
          onLike={() => like.toggle(current)}
          onPrev={currentIndex > 0 ? () => setSelected(currentIndex - 1) : null}
          onNext={currentIndex < drafts.length - 1 ? () => setSelected(currentIndex + 1) : null}
          onClose={() => setViewing(false)}
        />
      )}
      {editing && <PostEditor posts={editing.posts} day={editing.day} time={editing.time} onClose={() => setEditing(null)} />}
    </div>
  );
}
