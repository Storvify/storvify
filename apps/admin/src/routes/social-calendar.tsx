import { useAdminPosts, useSavePost } from '@storvify/api-client';
import { POST_SLOTS, type AdminPost } from '@storvify/shared';
import { useEffect, useMemo, useState, type DragEvent } from 'react';
import { useSearchParams } from 'react-router';
import {
  addDays,
  at,
  minutesOf,
  movable,
  offSlot,
  PlatformIcons,
  statusStyle,
  usePostLabel,
  type Shared,
} from '../components/calendar-parts';
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from '../components/icons';
import { PostEditor } from '../components/post-editor';
import { usePostMenu } from '../components/post-menu';
import { groupPosts, profilesOf, siblingsOf } from '../components/post-groups';
import { LoadState, softButton } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';
import { SectionHeader } from '../components/section-header';
import { Pill } from '../components/tab-header';
import { TimeGrid } from '../components/time-grid';
import { Toast, type ToastMessage } from '../components/toast';
import { localDay, mondayOf, weekNumber } from '../lib/dates';

type View = 'month' | 'week' | 'day';
const VIEWS = ['month', 'week', 'day'] as const;

// Så mange opslag vises pr. dag i månedsvisningen, før resten samles i "+N".
const MONTH_MAX = 3;

// Under md er ugen for bred til skærmen; der åbner kalenderen på dagen, og
// et tryk på en dag i måneden åbner dagen.
const isNarrow = () => !window.matchMedia('(min-width: 48rem)').matches;

/** Første og sidste dag (eksklusiv), visningen dækker. Måneden fylder hele uger. */
function rangeOf(view: View, anchor: Date): { start: Date; end: Date } {
  if (view === 'day') {
    const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
    return { start, end: addDays(start, 1) };
  }
  if (view === 'week') {
    const start = mondayOf(anchor);
    return { start, end: addDays(start, 7) };
  }
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const start = mondayOf(first);
  const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
  return { start, end: addDays(mondayOf(last), 7) };
}

// Kalenderen over opslag: måned, uge eller dag. Visning og dato står i
// adressen (?view=month&date=YYYY-MM-DD), så den kan deles og overlever en
// genindlæsning. Kladder og godkendte opslag kan trækkes til en ny dag eller
// et nyt tidspunkt.
export function SocialCalendar() {
  const { t, locale } = useI18n();
  const [params, setParams] = useSearchParams();
  const view: View = VIEWS.find((v) => v === params.get('view')) ?? (isNarrow() ? 'day' : 'week');
  const dateParam = params.get('date');
  const anchor = useMemo(
    () => (dateParam ? new Date(`${dateParam}T12:00:00`) : new Date()),
    [dateParam],
  );
  const { start, end } = useMemo(() => rangeOf(view, anchor), [view, anchor]);
  // Flyttede opslag står på deres nye plads, fra de slippes, til serveren har svaret.
  const [moved, setMoved] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [spoken, setSpoken] = useState('');
  const list = useAdminPosts({ from: start.toISOString(), to: end.toISOString() });
  const save = useSavePost();
  const postMenu = usePostMenu();
  const [editing, setEditing] = useState<{ posts: AdminPost[]; day: string; time?: string } | null>(
    null,
  );
  const now = useNow();
  const today = localDay(now);

  // Ét kort pr. opslag: den danske udgave står for begge (post-groups).
  const all = useMemo(() => list.data?.items ?? [], [list.data]);
  const profiles = useMemo(() => profilesOf(all), [all]);
  const items = useMemo(
    () =>
      groupPosts(all)
        .map((post) => ({ ...post, scheduledAt: moved[post.id] ?? post.scheduledAt }))
        .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
    [all, moved],
  );
  const byDay = useMemo(() => {
    const map = new Map<string, AdminPost[]>();
    for (const post of items) {
      const day = localDay(new Date(post.scheduledAt));
      map.set(day, [...(map.get(day) ?? []), post]);
    }
    return map;
  }, [items]);

  const go = (next: { view?: View; date?: Date | null }) => {
    const nextView = next.view ?? view;
    const nextDate = next.date === undefined ? dateParam : next.date && localDay(next.date);
    setParams({ view: nextView, ...(nextDate ? { date: nextDate } : {}) });
  };
  const step = (by: -1 | 1) => {
    if (view === 'month')
      go({ date: new Date(anchor.getFullYear(), anchor.getMonth() + by, 1, 12) });
    else go({ date: addDays(anchor, view === 'week' ? by * 7 : by) });
  };

  /** "torsdag kl. 14", og med dato, når det er mere end en uge væk. */
  function when(date: Date): string {
    const near = Math.abs(date.getTime() - Date.now()) < 6 * 86_400_000;
    const day = new Intl.DateTimeFormat(
      locale,
      near ? { weekday: 'long' } : { weekday: 'long', day: 'numeric', month: 'long' },
    ).format(date);
    const time =
      locale === 'da' && date.getMinutes() === 0
        ? String(date.getHours())
        : new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(date);
    return t('social.drag.when', { day, time });
  }

  // Api'en flytter den anden udgave med (samme tidspunkt i en gruppe).
  function move(post: AdminPost, to: Date, undoable = true) {
    const from = new Date(post.scheduledAt);
    if (to.getTime() === from.getTime() || to < new Date()) return;
    const scheduledAt = to.toISOString();
    setMoved((was) => ({ ...was, [post.id]: scheduledAt }));
    setToast({
      id: Date.now(),
      text: t('social.drag.done', { when: when(to) }),
      action:
        undoable && from > new Date()
          ? { label: t('social.drag.undo'), run: () => move({ ...post, scheduledAt }, from, false) }
          : undefined,
    });
    save.mutate(
      {
        id: post.id,
        input: {
          status: post.status === 'approved' ? 'approved' : 'draft',
          scheduledAt,
          platforms: post.platforms,
          caption: post.caption,
          mediaUrl: post.mediaUrl,
          mediaType: post.mediaType,
          carouselUrls: post.carouselUrls,
          bookId: post.bookId,
        },
      },
      { onError: () => setToast(null), onSettled: () => setMoved({}) },
    );
  }

  // Piletasterne bladrer, T går til i dag. Ikke mens man skriver eller redigerer.
  useEffect(() => {
    if (editing) return;
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        target.closest('input, textarea, select, [contenteditable]')
      )
        return;
      if (event.key === 'ArrowLeft') step(-1);
      else if (event.key === 'ArrowRight') step(1);
      else if (event.key === 't' || event.key === 'T') go({ date: null });
      else return;
      event.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const monday = mondayOf(anchor);
  const title =
    view === 'month'
      ? capitalize(
          new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(anchor),
        )
      : view === 'week'
        ? t('social.week', { week: weekNumber(monday) })
        : capitalize(
            new Intl.DateTimeFormat(locale, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            }).format(anchor),
          );
  const range = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const subtitle =
    view === 'week'
      ? range.formatRange(monday, addDays(monday, 6))
      : view === 'day'
        ? String(anchor.getFullYear())
        : '';
  const planned = items.filter(
    (p) =>
      (p.status === 'approved' || p.status === 'published') &&
      new Date(p.scheduledAt) >= monday &&
      new Date(p.scheduledAt) < addDays(monday, 7),
  ).length;

  const shared = {
    byDay,
    profiles,
    loaded: !!list.data,
    today,
    now,
    onOpen: (post: AdminPost) =>
      setEditing({ posts: siblingsOf(all, post), day: localDay(new Date(post.scheduledAt)) }),
    onNew: (day: string, time?: string) => setEditing({ posts: [], day, time }),
    onMove: move,
    onMenu: postMenu.open,
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        action={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              setEditing({ posts: [], day: view === 'day' ? localDay(anchor) : today })
            }
          >
            <PlusIcon className="size-[18px]" />
            {t('social.new')}
          </button>
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => go({ date: null })}
          title="T"
        >
          {t('social.today')}
        </button>
        <div className="flex gap-1">
          <button
            type="button"
            className={`${softButton} btn-square`}
            aria-label={t('social.prev')}
            title="←"
            onClick={() => step(-1)}
          >
            <ChevronLeftIcon className="size-5" />
          </button>
          <button
            type="button"
            className={`${softButton} btn-square`}
            aria-label={t('social.next')}
            title="→"
            onClick={() => step(1)}
          >
            <ChevronRightIcon className="size-5" />
          </button>
        </div>
        <h2 className="text-lg font-bold" aria-live="polite">
          {title}
          {subtitle && <span className="sv-muted ml-2 text-[15px] font-normal">{subtitle}</span>}
        </h2>
        {(list.isFetching || save.isPending) && (
          <span className="loading loading-spinner loading-sm sv-muted" />
        )}
        <div
          role="group"
          aria-label={t('social.views')}
          className="ml-auto inline-flex rounded-full bg-base-200 p-1"
        >
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={v === view}
              onClick={() => go({ view: v })}
              className="relative inline-flex h-9 items-center rounded-full px-4 text-[15px] text-(--muted) transition-colors hover:text-base-content aria-pressed:font-medium aria-pressed:text-base-content"
            >
              {v === view && <Pill id="calendar-view" value={v} />}
              <span className="relative">{t(`social.view.${v}`)}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="sv-muted flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px]">
        {(['draft', 'approved', 'published', 'failed'] as const).map((status) => (
          <span key={status} className="inline-flex items-center gap-1.5">
            <span className={`size-2.5 rounded-full ${statusStyle[status].dot}`} />
            {t(`social.status.${status}`)}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-4 rounded-sm bg-secondary/25" />
          {t('social.slots', {
            morning: `${POST_SLOTS[0].from}-${POST_SLOTS[0].to}`,
            evening: `${POST_SLOTS[1].from}-${POST_SLOTS[1].to}`,
          })}
        </span>
        {view === 'week' && (
          <span className="ml-auto">{t('social.planned', { count: planned })}</span>
        )}
      </div>
      {save.isError && <p className="text-[14px] text-error">{t('social.moveError')}</p>}
      {postMenu.menu}
      <LoadState pending={false} error={list.error} skeleton={null} />
      {view === 'month' ? (
        <MonthView
          {...shared}
          start={start}
          end={end}
          month={anchor.getMonth()}
          onDay={(day) => go({ view: 'day', date: day })}
          onWeek={(day) => go({ view: 'week', date: day })}
        />
      ) : (
        <TimeGrid
          {...shared}
          announce={(step, date) => setSpoken(t(`social.drag.${step}`, { when: when(date) }))}
          days={view === 'week' ? Array.from({ length: 7 }, (_, i) => addDays(start, i)) : [start]}
          onDay={(day) => go({ view: 'day', date: day })}
        />
      )}
      <p aria-live="assertive" className="sr-only">
        {spoken}
      </p>
      <Toast message={toast} onClose={() => setToast(null)} />
      {editing && (
        <PostEditor
          posts={editing.posts}
          day={editing.day}
          time={editing.time}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Klokken nu, opdateret hvert minut (linjen for "nu" og hvad der er fortid). */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** Opslaget, der trækkes lige nu. HTML-træk giver ikke data under dragover. */
let dragged: { post: AdminPost } | null = null;

function dragProps(post: AdminPost) {
  if (!movable(post)) return {};
  return {
    draggable: true,
    onDragStart: (event: DragEvent<HTMLElement>) => {
      dragged = { post };
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', post.id);
    },
    onDragEnd: () => {
      dragged = null;
    },
  };
}

// Måned: hele uger fra mandag. Opslag kan trækkes til en anden dag og
// beholder deres klokkeslæt. Et klik på en tom plads giver et nyt opslag.
function MonthView({
  byDay,
  profiles,
  today,
  start,
  end,
  month,
  onOpen,
  onNew,
  onMove,
  onMenu,
  onDay,
  onWeek,
}: Shared & {
  start: Date;
  end: Date;
  month: number;
  onDay: (day: Date) => void;
  onWeek: (day: Date) => void;
}) {
  const { t, locale } = useI18n();
  const { time, label } = usePostLabel();
  const [over, setOver] = useState<string | null>(null);
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const longDay = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const weeks: Date[] = [];
  for (let monday = start; monday < end; monday = addDays(monday, 7)) weeks.push(monday);

  function target(date: Date) {
    const day = localDay(date);
    if (!dragged) return null;
    const from = new Date(dragged.post.scheduledAt);
    const to = at(day, minutesOf(from));
    return to > new Date() ? to : null;
  }

  return (
    <div className="overflow-x-auto rounded-box border border-line bg-base-200">
      <div className="md:min-w-[760px]">
        <div className="grid grid-cols-[28px_repeat(7,minmax(0,1fr))] border-b border-line md:grid-cols-[40px_repeat(7,minmax(0,1fr))]">
          <span />
          {Array.from({ length: 7 }, (_, i) => (
            <span
              key={i}
              className="sv-muted px-1 py-2 text-center text-[12px] md:px-3 md:text-left md:text-[13px]"
            >
              {weekday.format(addDays(start, i)).replace('.', '')}
            </span>
          ))}
        </div>
        {weeks.map((monday) => (
          <div
            key={localDay(monday)}
            className="grid grid-cols-[28px_repeat(7,minmax(0,1fr))] border-b border-line last:border-b-0 md:grid-cols-[40px_repeat(7,minmax(0,1fr))]"
          >
            <button
              type="button"
              onClick={() => onWeek(monday)}
              aria-label={t('social.week', { week: weekNumber(monday) })}
              className="sv-muted pt-2.5 text-[12px] tabular-nums hover:text-base-content"
            >
              {weekNumber(monday)}
            </button>
            {Array.from({ length: 7 }, (_, i) => {
              const date = addDays(monday, i);
              const day = localDay(date);
              const posts = byDay.get(day) ?? [];
              const outside = date.getMonth() !== month;
              const isToday = day === today;
              const past = day < today;
              const shown = posts.length > MONTH_MAX ? posts.slice(0, MONTH_MAX - 1) : posts;
              return (
                <section
                  key={day}
                  aria-label={longDay.format(date)}
                  onDragOver={(event) => {
                    if (!target(date)) return;
                    event.preventDefault();
                    setOver(day);
                  }}
                  onDragLeave={() => setOver((current) => (current === day ? null : current))}
                  onDrop={(event) => {
                    event.preventDefault();
                    setOver(null);
                    const to = target(date);
                    if (dragged && to) onMove(dragged.post, to);
                  }}
                  // Et klik på dagens tomme plads giver et nyt opslag den dag.
                  // Med tastaturet bruges plusknappen. På en smal skærm er
                  // cellen for lille til opslagene, så et tryk åbner dagen.
                  onClick={(event) => {
                    if ((event.target as HTMLElement).closest('button')) return;
                    if (isNarrow()) onDay(date);
                    else if (!past) onNew(day);
                  }}
                  className={`group flex min-h-16 cursor-pointer flex-col items-center gap-1 border-l border-line p-1 transition-colors md:min-h-32 md:items-stretch md:p-1.5 ${
                    over === day ? 'bg-primary/10' : outside ? 'bg-base-100/40' : ''
                  } ${past ? 'md:cursor-default' : 'hover:bg-base-300/30'}`}
                >
                  <header className="flex items-center justify-between md:px-1">
                    <button
                      type="button"
                      onClick={() => onDay(date)}
                      className={`grid size-7 place-items-center rounded-full text-[14px] tabular-nums transition-colors ${
                        isToday
                          ? 'bg-primary font-bold text-primary-content'
                          : outside
                            ? 'sv-muted hover:bg-base-300'
                            : 'font-medium hover:bg-base-300'
                      }`}
                    >
                      {date.getDate()}
                    </button>
                    {!past && (
                      <button
                        type="button"
                        // Ved hover med mus; altid på en skærm uden hover.
                        className="btn btn-ghost btn-circle btn-xs hidden opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100 md:inline-flex [@media(hover:none)]:opacity-100"
                        aria-label={t('social.newOn', { day: longDay.format(date) })}
                        onClick={() => onNew(day)}
                      >
                        <PlusIcon className="size-4" />
                      </button>
                    )}
                  </header>
                  {shown.map((post) => (
                    <button
                      key={post.id}
                      type="button"
                      {...dragProps(post)}
                      onClick={() => onOpen(post)}
                      onContextMenu={onMenu(post)}
                      aria-label={label(post)}
                      title={label(post)}
                      className={`hidden w-full items-center gap-1.5 rounded-md border-l-[3px] px-1.5 py-1 text-left text-[13px] transition-colors hover:bg-base-300/60 md:flex ${statusStyle[post.status].bar} ${statusStyle[post.status].card} ${
                        movable(post) ? 'cursor-grab active:cursor-grabbing' : ''
                      }`}
                    >
                      <span
                        className={`font-bold tabular-nums ${offSlot(post) ? 'sv-off-slot' : ''}`}
                      >
                        {time(post)}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{post.caption}</span>
                      <PlatformIcons post={post} profiles={profiles.get(post.id)} />
                    </button>
                  ))}
                  {posts.length > shown.length && (
                    <button
                      type="button"
                      onClick={() => onDay(date)}
                      className="sv-muted hidden rounded-md px-1.5 text-left text-[13px] font-medium hover:text-base-content md:block"
                    >
                      {t('social.more', { count: posts.length - shown.length })}
                    </button>
                  )}
                  {/* På en smal skærm en prik pr. opslag i statusfarven; dagen viser dem. */}
                  {posts.length > 0 && (
                    <span
                      aria-hidden
                      className="flex flex-wrap items-center justify-center gap-1 md:hidden"
                    >
                      {posts.slice(0, MONTH_MAX).map((post) => (
                        <span
                          key={post.id}
                          className={`size-1.5 rounded-full ${statusStyle[post.status].dot}`}
                        />
                      ))}
                      {posts.length > MONTH_MAX && (
                        <span className="sv-muted text-[11px] leading-none">
                          +{posts.length - MONTH_MAX}
                        </span>
                      )}
                    </span>
                  )}
                </section>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
