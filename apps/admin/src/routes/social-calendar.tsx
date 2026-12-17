import { useAdminPosts, useSavePost } from '@storvify/api-client';
import { POST_SLOTS, type AdminPost, type PostProfile } from '@storvify/shared';
import { useEffect, useMemo, useRef, useState, type DragEvent, type MouseEvent } from 'react';
import { useSearchParams } from 'react-router';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  FacebookIcon,
  ImageIcon,
  InstagramIcon,
  PlusIcon,
  VideoIcon,
} from '../components/icons';
import { inSlot, PostEditor } from '../components/post-editor';
import { usePostMenu } from '../components/post-menu';
import { groupPosts, profilesOf, siblingsOf } from '../components/post-groups';
import { LoadState, softButton } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';
import { CalendarHeader } from '../components/social-header';
import { localDay, mondayOf, weekNumber } from '../lib/dates';

type View = 'month' | 'week' | 'day';
const VIEWS = ['month', 'week', 'day'] as const;

// Uge- og dagsvisningen: højden på en time og på et opslag. Opslag har ingen
// varighed, så kortet har fast højde og lægges ved siden af hinanden, hvis de
// overlapper.
const HOUR_HEIGHT = 64;
const CARD_HEIGHT = 56;
// Et opslag, der trækkes i tidsgitteret, lander på hele kvarterer.
const SNAP_MINUTES = 15;
// Så mange opslag vises pr. dag i månedsvisningen, før resten samles i "+N".
const MONTH_MAX = 3;

// Under md er ugen for bred til skærmen; der åbner kalenderen på dagen, og
// et tryk på en dag i måneden åbner dagen.
const isNarrow = () => !window.matchMedia('(min-width: 48rem)').matches;

const statusStyle: Record<AdminPost['status'], { bar: string; dot: string; card: string }> = {
  draft: { bar: 'border-base-content/35', dot: 'bg-base-content/40', card: 'bg-base-100' },
  approved: { bar: 'border-info', dot: 'bg-info', card: 'bg-base-100' },
  published: { bar: 'border-success', dot: 'bg-success', card: 'bg-base-100' },
  failed: { bar: 'border-error', dot: 'bg-error', card: 'bg-error/10' },
  rejected: {
    bar: 'border-base-300',
    dot: 'bg-base-300',
    card: 'bg-base-100 opacity-55 line-through',
  },
};

// Kun kladder og godkendte kan flyttes; de andre sætter workeren.
const movable = (post: AdminPost) => post.status === 'draft' || post.status === 'approved';

function addDays(date: Date, by: number): Date {
  const next = new Date(date);
  next.setDate(date.getDate() + by);
  return next;
}

function minutesOf(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

/** Opslagets tid som "hh:mm", uanset sprog (Intl giver "07.00" på dansk). */
function offSlot(post: AdminPost): boolean {
  const date = new Date(post.scheduledAt);
  const pad = (n: number) => String(n).padStart(2, '0');
  return !inSlot(`${pad(date.getHours())}:${pad(date.getMinutes())}`);
}

function toMinutes(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/** Dagen kl. hh:mm lokal tid. */
function at(day: string, minutes: number): Date {
  const date = new Date(`${day}T00:00:00`);
  date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return date;
}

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

/** Opslag, der overlapper i tid, deler bredden i baner. */
function layout(posts: AdminPost[]) {
  const out: { post: AdminPost; top: number; lane: number; lanes: number }[] = [];
  let cluster: typeof out = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;
  const flush = () => {
    for (const item of cluster) item.lanes = laneEnds.length;
    cluster = [];
    laneEnds = [];
  };
  for (const post of posts) {
    const top = (minutesOf(new Date(post.scheduledAt)) / 60) * HOUR_HEIGHT;
    if (top >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= top);
    if (lane === -1) lane = laneEnds.push(0) - 1;
    laneEnds[lane] = top + CARD_HEIGHT;
    clusterEnd = Math.max(clusterEnd, top + CARD_HEIGHT);
    const item = { post, top, lane, lanes: 1 };
    cluster.push(item);
    out.push(item);
  }
  flush();
  return out;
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
  const list = useAdminPosts({ from: start.toISOString(), to: end.toISOString() });
  const save = useSavePost();
  const postMenu = usePostMenu();
  const [editing, setEditing] = useState<{ posts: AdminPost[]; day: string; time?: string } | null>(
    null,
  );
  const now = useNow();
  const today = localDay(now);

  // Et opslag, der er ved at blive flyttet, vises allerede på sin nye plads.
  const moving = save.isPending ? save.variables : undefined;
  // Ét kort pr. opslag: den danske udgave står for begge (post-groups).
  const all = useMemo(() => list.data?.items ?? [], [list.data]);
  const profiles = useMemo(() => profilesOf(all), [all]);
  const items = useMemo(
    () =>
      groupPosts(all)
        .map((post) =>
          post.id === moving?.id ? { ...post, scheduledAt: moving.input.scheduledAt } : post,
        )
        .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
    [all, moving],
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

  // Api'en flytter den anden udgave med (samme tidspunkt i en gruppe).
  function move(post: AdminPost, to: Date) {
    if (to.getTime() === new Date(post.scheduledAt).getTime() || to < new Date()) return;
    save.mutate({
      id: post.id,
      input: {
        status: post.status === 'approved' ? 'approved' : 'draft',
        scheduledAt: to.toISOString(),
        platforms: post.platforms,
        caption: post.caption,
        mediaUrl: post.mediaUrl,
        mediaType: post.mediaType,
        carouselUrls: post.carouselUrls,
        bookId: post.bookId,
      },
    });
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
      <CalendarHeader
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
              className="inline-flex h-9 items-center rounded-full px-4 text-[15px] text-base-content/72 transition-colors hover:text-base-content aria-pressed:bg-primary/15 aria-pressed:font-medium aria-pressed:text-base-content"
            >
              {t(`social.view.${v}`)}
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
          days={view === 'week' ? Array.from({ length: 7 }, (_, i) => addDays(start, i)) : [start]}
          onDay={(day) => go({ view: 'day', date: day })}
        />
      )}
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

type Shared = {
  byDay: Map<string, AdminPost[]>;
  // Profilerne pr. kort (DA, EN eller begge).
  profiles: Map<string, PostProfile[]>;
  // Opslagene er hentet (første gang).
  loaded: boolean;
  today: string;
  now: Date;
  onOpen: (post: AdminPost) => void;
  // Et nyt opslag den dag, evt. på det klokkeslæt ("hh:mm"), man klikkede på.
  onNew: (day: string, time?: string) => void;
  onMove: (post: AdminPost, to: Date) => void;
  // Højreklik: Forsøg igen og Slet (usePostMenu).
  onMenu: (post: AdminPost) => (event: MouseEvent<HTMLElement>) => void;
};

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
let dragged: { post: AdminPost; grabY: number } | null = null;

function dragProps(post: AdminPost) {
  if (!movable(post)) return {};
  return {
    draggable: true,
    onDragStart: (event: DragEvent<HTMLElement>) => {
      dragged = { post, grabY: event.clientY - event.currentTarget.getBoundingClientRect().top };
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', post.id);
    },
    onDragEnd: () => {
      dragged = null;
    },
  };
}

function PlatformIcons({
  post,
  profiles,
}: {
  post: AdminPost;
  profiles: PostProfile[] | undefined;
}) {
  const { t } = useI18n();
  return (
    <span className="sv-muted inline-flex shrink-0 items-center gap-0.5">
      {post.platforms.includes('instagram') && <InstagramIcon className="size-3.5" />}
      {post.platforms.includes('facebook') && <FacebookIcon className="size-3.5" />}
      {(profiles ?? [post.profile]).map((profile) => (
        <span key={profile} className="ml-0.5 text-[11px] font-semibold tracking-wide">
          {t(`social.profile.${profile}`)}
        </span>
      ))}
    </span>
  );
}

function Thumb({ post, size }: { post: AdminPost; size: string }) {
  if (post.mediaType === 'video') {
    return (
      <span className={`${size} grid shrink-0 place-items-center rounded-lg bg-base-300`}>
        <VideoIcon className="sv-muted size-4" />
      </span>
    );
  }
  return post.mediaUrl ? (
    <img
      src={post.mediaUrl}
      alt=""
      loading="lazy"
      draggable={false}
      className={`${size} shrink-0 rounded-lg bg-base-300 object-cover`}
    />
  ) : (
    <span className={`${size} grid shrink-0 place-items-center rounded-lg bg-base-300`}>
      <ImageIcon className="sv-muted size-4" />
    </span>
  );
}

function usePostLabel() {
  const { t, locale } = useI18n();
  const timeFormat = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' });
  return {
    time: (post: AdminPost) => timeFormat.format(new Date(post.scheduledAt)),
    label: (post: AdminPost) =>
      [
        timeFormat.format(new Date(post.scheduledAt)),
        t(`social.status.${post.status}`),
        post.platforms.map((p) => t(`social.platform.${p}`)).join(', '),
        post.caption.slice(0, 80),
      ].join(', '),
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
    <div className="overflow-x-auto rounded-box border border-base-300 bg-base-200">
      <div className="md:min-w-[760px]">
        <div className="grid grid-cols-[28px_repeat(7,minmax(0,1fr))] border-b border-base-300 md:grid-cols-[40px_repeat(7,minmax(0,1fr))]">
          <span />
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} className="sv-muted px-1 py-2 text-center text-[12px] uppercase tracking-wider md:px-3 md:text-left md:text-[13px]">
              {weekday.format(addDays(start, i)).replace('.', '')}
            </span>
          ))}
        </div>
        {weeks.map((monday) => (
          <div
            key={localDay(monday)}
            className="grid grid-cols-[28px_repeat(7,minmax(0,1fr))] border-b border-base-300 last:border-b-0 md:grid-cols-[40px_repeat(7,minmax(0,1fr))]"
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
                  className={`group flex min-h-16 cursor-pointer flex-col items-center gap-1 border-l border-base-300 p-1 transition-colors md:min-h-32 md:items-stretch md:p-1.5 ${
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
                        className={`font-bold tabular-nums ${offSlot(post) ? 'text-warning' : ''}`}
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
                    <span aria-hidden className="flex flex-wrap items-center justify-center gap-1 md:hidden">
                      {posts.slice(0, MONTH_MAX).map((post) => (
                        <span key={post.id} className={`size-1.5 rounded-full ${statusStyle[post.status].dot}`} />
                      ))}
                      {posts.length > MONTH_MAX && (
                        <span className="sv-muted text-[11px] leading-none">+{posts.length - MONTH_MAX}</span>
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

// Uge og dag: et tidsgitter med døgnets timer, de faste tidsrum fremhævet og
// en linje for "nu". Opslag kan trækkes til en anden dag og et andet
// tidspunkt (hele kvarterer). Et klik på en tom plads giver et nyt opslag på
// det kvarter, man klikkede på.
function TimeGrid({
  days,
  byDay,
  profiles,
  today,
  now,
  loaded,
  onOpen,
  onNew,
  onMove,
  onMenu,
  onDay,
}: Shared & { days: Date[]; onDay: (day: Date) => void }) {
  const { t, locale } = useI18n();
  const { time, label } = usePostLabel();
  const scroller = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState<{ day: string; minutes: number } | null>(null);
  // Det kvarter, musen står over, hvor et klik laver et nyt opslag.
  const [hover, setHover] = useState<{ day: string; minutes: number } | null>(null);
  const single = days.length === 1;
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const longDay = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const hourFormat = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' });
  const cols = single
    ? 'grid-cols-[56px_minmax(0,1fr)]'
    : 'grid-cols-[56px_repeat(7,minmax(0,1fr))]';

  // Rul til periodens første opslag, ellers til morgenens tidsrum. Kun når
  // perioden skifter, ikke når et opslag flyttes.
  const firstDay = localDay(days[0]!);
  const earliest = Math.min(
    ...days.flatMap((date) =>
      (byDay.get(localDay(date)) ?? []).map((post) => minutesOf(new Date(post.scheduledAt))),
    ),
  );
  const scrolledFor = useRef<string | null>(null);
  useEffect(() => {
    if (!loaded || !scroller.current || scrolledFor.current === firstDay) return;
    scrolledFor.current = firstDay;
    const minutes = Number.isFinite(earliest) ? earliest : toMinutes(POST_SLOTS[0].from);
    scroller.current.scrollTop = (minutes / 60 - 1) * HOUR_HEIGHT;
  }, [loaded, firstDay, earliest]);

  function target(
    day: string,
    event: DragEvent<HTMLElement>,
  ): { minutes: number; to: Date } | null {
    if (!dragged) return null;
    const y = event.clientY - event.currentTarget.getBoundingClientRect().top - dragged.grabY;
    const raw = (y / HOUR_HEIGHT) * 60;
    const minutes = Math.min(
      24 * 60 - SNAP_MINUTES,
      Math.max(0, Math.round(raw / SNAP_MINUTES) * SNAP_MINUTES),
    );
    const to = at(day, minutes);
    return to > new Date() ? { minutes, to } : null;
  }

  /** Kvarteret under musen, hvis det ikke er gået, og musen ikke står på et opslag. */
  function spot(day: string, event: MouseEvent<HTMLElement>): number | null {
    if ((event.target as HTMLElement).closest('button')) return null;
    const y = event.clientY - event.currentTarget.getBoundingClientRect().top;
    const minutes = Math.min(
      24 * 60 - SNAP_MINUTES,
      Math.max(0, Math.floor(((y / HOUR_HEIGHT) * 60) / SNAP_MINUTES) * SNAP_MINUTES),
    );
    return at(day, minutes) > new Date() ? minutes : null;
  }

  return (
    <div className="overflow-x-auto rounded-box border border-base-300 bg-base-200">
      <div className={single ? '' : 'min-w-[860px]'}>
        <div className={`grid ${cols} border-b border-base-300`}>
          <span />
          {days.map((date) => {
            const day = localDay(date);
            const isToday = day === today;
            return (
              <div
                key={day}
                className="flex items-center justify-between gap-1 border-l border-base-300 px-2 py-2"
              >
                <button
                  type="button"
                  onClick={() => onDay(date)}
                  disabled={single}
                  className="flex items-center gap-1.5 rounded-full pr-2 transition-colors enabled:hover:bg-base-300"
                >
                  <span
                    className={`grid size-8 place-items-center rounded-full text-[15px] font-bold tabular-nums ${isToday ? 'bg-primary text-primary-content' : ''}`}
                  >
                    {date.getDate()}
                  </span>
                  <span className="sv-muted text-[13px] uppercase tracking-wider">
                    {weekday.format(date).replace('.', '')}
                  </span>
                </button>
                {day >= today && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-circle btn-xs"
                    aria-label={t('social.newOn', { day: longDay.format(date) })}
                    onClick={() => onNew(day)}
                  >
                    <PlusIcon className="size-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <div ref={scroller} className="max-h-[68vh] overflow-y-auto">
          <div className={`grid ${cols}`} style={{ height: 24 * HOUR_HEIGHT }}>
            <div className="relative">
              {Array.from({ length: 23 }, (_, i) => (
                <span
                  key={i}
                  className="sv-muted absolute right-2 -translate-y-1/2 text-[12px] tabular-nums"
                  style={{ top: (i + 1) * HOUR_HEIGHT }}
                >
                  {hourFormat.format(at(today, (i + 1) * 60))}
                </span>
              ))}
            </div>
            {days.map((date) => {
              const day = localDay(date);
              const isToday = day === today;
              const past = day < today;
              return (
                <div
                  key={day}
                  role="group"
                  aria-label={longDay.format(date)}
                  className={`relative border-l border-base-300 ${past ? 'bg-base-100/40' : ''} ${hover?.day === day ? 'cursor-pointer' : ''}`}
                  onMouseMove={(event) => {
                    const minutes = spot(day, event);
                    if (minutes === null) return setHover(null);
                    if (hover?.day !== day || hover.minutes !== minutes) setHover({ day, minutes });
                  }}
                  onMouseLeave={() => setHover(null)}
                  onClick={(event) => {
                    const minutes = spot(day, event);
                    if (minutes === null) return;
                    setHover(null);
                    onNew(
                      day,
                      `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`,
                    );
                  }}
                  onDragOver={(event) => {
                    const hit = target(day, event);
                    if (!hit) return setOver(null);
                    event.preventDefault();
                    if (over?.day !== day || over.minutes !== hit.minutes)
                      setOver({ day, minutes: hit.minutes });
                  }}
                  onDragLeave={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                      setOver(null);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const hit = target(day, event);
                    setOver(null);
                    if (dragged && hit) onMove(dragged.post, hit.to);
                  }}
                >
                  {Array.from({ length: 24 }, (_, i) => (
                    <div
                      key={i}
                      className="border-b border-base-300/70"
                      style={{ height: HOUR_HEIGHT }}
                    />
                  ))}
                  {POST_SLOTS.map((slot) => {
                    const from = toMinutes(slot.from);
                    return (
                      <div
                        key={slot.from}
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 bg-secondary/7"
                        style={{
                          top: (from / 60) * HOUR_HEIGHT,
                          height: ((toMinutes(slot.to) - from) / 60) * HOUR_HEIGHT,
                        }}
                      />
                    );
                  })}
                  {isToday && (
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-x-0 z-20 border-t-2 border-secondary"
                      style={{ top: (minutesOf(now) / 60) * HOUR_HEIGHT }}
                    >
                      <span className="absolute -left-1 -top-[5px] size-2 rounded-full bg-secondary" />
                    </div>
                  )}
                  {over?.day === day && (
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-x-1 z-10 rounded-lg border-2 border-dashed border-primary/50 bg-primary/10 px-2 py-1 text-[13px] font-bold tabular-nums"
                      style={{ top: (over.minutes / 60) * HOUR_HEIGHT, height: CARD_HEIGHT }}
                    >
                      {hourFormat.format(at(day, over.minutes))}
                    </div>
                  )}
                  {hover?.day === day && !over && (
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-x-1 z-10 flex items-start gap-1 rounded-lg border-2 border-dashed border-primary/40 px-2 py-1 text-[13px] font-bold tabular-nums"
                      style={{ top: (hover.minutes / 60) * HOUR_HEIGHT, height: CARD_HEIGHT }}
                    >
                      <PlusIcon className="mt-0.5 size-3.5" />
                      {hourFormat.format(at(day, hover.minutes))}
                    </div>
                  )}
                  {layout(byDay.get(day) ?? []).map(({ post, top, lane, lanes }) => {
                    const style = statusStyle[post.status];
                    const compact = lanes > 1 && !single;
                    return (
                      <button
                        key={post.id}
                        type="button"
                        {...dragProps(post)}
                        onClick={() => onOpen(post)}
                        onContextMenu={onMenu(post)}
                        aria-label={label(post)}
                        title={label(post)}
                        className={`absolute z-[5] flex gap-2 overflow-hidden rounded-lg border-l-[3px] p-1.5 text-left shadow-sm transition-[filter] hover:brightness-95 ${style.bar} ${style.card} ${
                          movable(post) ? 'cursor-grab active:cursor-grabbing' : ''
                        }`}
                        style={{
                          top,
                          height: CARD_HEIGHT - 2,
                          left: `calc(${(lane / lanes) * 100}% + 3px)`,
                          width: `calc(${100 / lanes}% - 6px)`,
                        }}
                      >
                        {!compact && <Thumb post={post} size={single ? 'size-11' : 'size-10'} />}
                        <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5">
                          <span className="flex items-center gap-1.5 text-[13px]">
                            <span
                              className={`font-bold tabular-nums ${offSlot(post) ? 'text-warning' : ''}`}
                            >
                              {time(post)}
                            </span>
                            {!compact && (
                              <PlatformIcons post={post} profiles={profiles.get(post.id)} />
                            )}
                            {single && (
                              <span className="sv-muted ml-auto">
                                {t(`social.status.${post.status}`)}
                              </span>
                            )}
                          </span>
                          <span className={`text-[13px] ${single ? 'line-clamp-1' : 'truncate'}`}>
                            {post.caption}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
