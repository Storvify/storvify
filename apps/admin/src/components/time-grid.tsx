import { POST_SLOTS, type AdminPost, type PostProfile } from '@storvify/shared';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { useI18n } from '../i18n/i18n';
import { localDay } from '../lib/dates';
import {
  at,
  CARD_HEIGHT,
  HOUR_HEIGHT,
  minutesOf,
  movable,
  offSlot,
  PlatformIcons,
  SNAP_MINUTES,
  statusStyle,
  Thumb,
  toMinutes,
  usePostLabel,
  type Shared,
} from './calendar-parts';
import { PlusIcon } from './icons';
import { DragLayer, DropField, usePostDrag, type DropTarget } from './post-drag';

type Announce = Parameters<typeof usePostDrag>[0]['announce'];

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

// Uge og dag: et tidsgitter med døgnets timer, de faste tidsrum fremhævet og
// en linje for "nu". Opslag kan trækkes til en anden dag og et andet
// tidspunkt (hele kvarterer). Et klik på en tom plads giver et nyt opslag på
// det kvarter, man klikkede på.
export function TimeGrid({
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
  announce,
}: Shared & { days: Date[]; onDay: (day: Date) => void; announce: Announce }) {
  const { t, locale } = useI18n();
  const { time, label } = usePostLabel();
  const scroller = useRef<HTMLDivElement>(null);
  const columns = useRef<HTMLDivElement>(null);
  const drag = usePostDrag({
    days: days.map(localDay),
    columns,
    scroller,
    onDrop: onMove,
    announce,
  });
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
  const liveTime = ({ index, minutes }: DropTarget) =>
    hourFormat.format(at(localDay(days[index]!), minutes));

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

  /** Kvarteret under musen, hvis det ikke er gået, og musen hverken trækker eller står på et opslag. */
  function spot(day: string, event: MouseEvent<HTMLElement>): number | null {
    if (drag.lifted || (event.target as HTMLElement).closest('button')) return null;
    const y = event.clientY - event.currentTarget.getBoundingClientRect().top;
    const minutes = Math.min(
      24 * 60 - SNAP_MINUTES,
      Math.max(0, Math.floor(((y / HOUR_HEIGHT) * 60) / SNAP_MINUTES) * SNAP_MINUTES),
    );
    return at(day, minutes) > new Date() ? minutes : null;
  }

  return (
    <div data-scroll-x className="overflow-x-auto rounded-box border border-line bg-base-200">
      <div className={single ? '' : 'min-w-[860px]'}>
        <div className={`grid ${cols} border-b border-line`}>
          <span />
          {days.map((date) => {
            const day = localDay(date);
            const isToday = day === today;
            return (
              <div
                key={day}
                className="flex items-center justify-between gap-1 border-l border-line px-2 py-2"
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
                  <span className="sv-muted text-[13px]">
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
          <div className="grid grid-cols-[56px_minmax(0,1fr)]" style={{ height: 24 * HOUR_HEIGHT }}>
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
            <div
              ref={columns}
              className="relative grid"
              style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
            >
              {days.map((date) => {
                const day = localDay(date);
                const isToday = day === today;
                const past = day < today;
                return (
                  <div
                    key={day}
                    role="group"
                    aria-label={longDay.format(date)}
                    className={`relative border-l border-line ${past ? 'bg-base-100/40' : ''} ${hover?.day === day ? 'cursor-pointer' : ''}`}
                    onMouseMove={(event) => {
                      const minutes = spot(day, event);
                      if (minutes === null) return setHover(null);
                      if (hover?.day !== day || hover.minutes !== minutes)
                        setHover({ day, minutes });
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
                  >
                    {Array.from({ length: 24 }, (_, i) => (
                      <div
                        key={i}
                        className="border-b border-line"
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
                    {hover?.day === day && (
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
                      const phase = drag.lifted?.post.id === post.id ? drag.lifted.phase : null;
                      return (
                        <button
                          key={post.id}
                          type="button"
                          {...drag.bind(post)}
                          data-compact={compact}
                          onClick={() => onOpen(post)}
                          onContextMenu={(event) =>
                            drag.holding() ? event.preventDefault() : onMenu(post)(event)
                          }
                          aria-label={label(post)}
                          aria-describedby={movable(post) ? 'post-drag-hint' : undefined}
                          title={label(post)}
                          className={`${cardClass} absolute z-[5] ${style.bar} ${style.card} ${
                            movable(post)
                              ? 'cursor-grab outline-1 -outline-offset-1 outline-transparent transition-[outline-color] duration-(--t-fast) [-webkit-touch-callout:none] select-none hover:outline-base-content/30'
                              : ''
                          }`}
                          style={{
                            top,
                            height: CARD_HEIGHT - 2,
                            left: `calc(${(lane / lanes) * 100}% + 3px)`,
                            width: `calc(${100 / lanes}% - 6px)`,
                            // Den gamle plads bliver stående dæmpet; den nye er tom, til kopien lander.
                            opacity: phase === 'land' ? 0 : phase ? 0.35 : undefined,
                          }}
                        >
                          <CardBody
                            post={post}
                            profiles={profiles.get(post.id)}
                            time={time(post)}
                            compact={compact}
                            single={single}
                          />
                        </button>
                      );
                    })}
                  </div>
                );
              })}
              <DropField target={drag.target} count={days.length} label={liveTime} />
            </div>
          </div>
        </div>
      </div>
      <DragLayer drag={drag}>
        {({ post, compact }, goal) => (
          <span
            className={`${cardClass} relative h-full w-full ${statusStyle[post.status].bar} ${statusStyle[post.status].card}`}
          >
            <CardBody
              post={post}
              profiles={profiles.get(post.id)}
              time={goal?.ok ? liveTime(goal) : time(post)}
              compact={compact}
              single={single}
            />
          </span>
        )}
      </DragLayer>
      <span id="post-drag-hint" className="sr-only">
        {t('social.drag.hint')}
      </span>
    </div>
  );
}

const cardClass = 'flex gap-2 overflow-hidden rounded-lg border-l-[3px] p-1.5 text-left';

/** Opslagets indhold. Det samme i gitteret og på kopien, der trækkes. */
function CardBody({
  post,
  profiles,
  time,
  compact,
  single,
}: {
  post: AdminPost;
  profiles: PostProfile[] | undefined;
  time: string;
  compact: boolean;
  single: boolean;
}) {
  const { t } = useI18n();
  return (
    <>
      {!compact && <Thumb post={post} size={single ? 'size-11' : 'size-10'} />}
      <span className="@container flex min-w-0 flex-1 flex-col justify-center gap-0.5">
        <span className="flex items-center gap-1.5 text-[13px]">
          <span className={`font-bold tabular-nums ${offSlot(post) ? 'sv-off-slot' : ''}`}>
            {time}
          </span>
          {!compact && <PlatformIcons post={post} profiles={profiles} />}
          {single && <span className="sv-muted ml-auto">{t(`social.status.${post.status}`)}</span>}
        </span>
        <span className={`text-[13px] ${single ? 'line-clamp-1' : 'truncate'}`}>
          {post.caption}
        </span>
      </span>
    </>
  );
}
