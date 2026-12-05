import type { PostMediaType, PostPlatform } from '@storvify/shared';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n/i18n';
import {
  BookmarkIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CommentIcon,
  HeartIcon,
  LanguageIcon,
  LikeIcon,
  MoreIcon,
  SendIcon,
  ShareIcon,
} from './icons';

export type Slide = { url: string; type: Exclude<PostMediaType, 'carousel'> };

// Feedet viser billeder mellem 4:5 (højt) og 1,91:1 (bredt); resten beskæres.
const clampRatio = (ratio: number) => Math.min(1.91, Math.max(0.8, ratio));

function Media({ slide, onRatio, className }: { slide: Slide; onRatio?: (ratio: number) => void; className: string }) {
  return slide.type === 'video' ? (
    <video
      src={slide.url}
      muted
      loop
      autoPlay
      playsInline
      onLoadedMetadata={(event) => onRatio?.(event.currentTarget.videoWidth / event.currentTarget.videoHeight)}
      className={className}
    />
  ) : (
    <img
      src={slide.url}
      alt=""
      onLoad={(event) => onRatio?.(event.currentTarget.naturalWidth / event.currentTarget.naturalHeight)}
      className={className}
    />
  );
}

// Storvifys S-logo, som på profilen på Instagram og Facebook.
function Avatar() {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-base-300">
      <img src="/favicon.png" alt="" className="size-5 object-contain" />
    </span>
  );
}

function Empty({ label }: { label: string }) {
  return <div className="sv-muted grid aspect-square place-items-center bg-base-300 p-6 text-center text-[14px]">{label}</div>;
}

/**
 * Sådan ser opslaget ud i feedet: Instagram med billedet først og teksten
 * under, Facebook med teksten først og billederne i et gitter. Kun til
 * øjemålet; Meta beskærer selv det endelige billede.
 */
export function PostPreview({
  platform,
  slides,
  caption,
  when,
  active,
  onActive,
}: {
  platform: PostPlatform;
  slides: Slide[];
  caption: string;
  when: string;
  // Det billede i karrusellen, der vises (delt med listen over billeder).
  active: number;
  onActive: (index: number) => void;
}) {
  const { t } = useI18n();
  const [ratio, setRatio] = useState(1);
  const text = caption.trim() || t('social.preview.noCaption');

  if (platform === 'instagram') {
    return (
      <article className="overflow-hidden rounded-box bg-base-100 text-[14px]">
        <header className="flex items-center gap-2.5 px-3 py-2.5">
          <Avatar />
          <span className="font-semibold">storvify</span>
          <MoreIcon className="ml-auto size-5" />
        </header>
        {slides.length === 0 ? (
          <Empty label={t('social.preview.noMedia')} />
        ) : (
          <div className="relative overflow-hidden bg-base-300" style={{ aspectRatio: clampRatio(ratio) }}>
            <div
              className="flex h-full transition-[translate] duration-300"
              style={{ translate: `-${active * 100}% 0` }}
            >
              {slides.map((slide, index) => (
                <Media
                  key={slide.url}
                  slide={slide}
                  onRatio={index === 0 ? setRatio : undefined}
                  className="h-full w-full shrink-0 object-cover"
                />
              ))}
            </div>
            {slides.length > 1 && (
              <>
                <span className="absolute top-3 right-3 rounded-full bg-black/60 px-2 py-0.5 text-[12px] font-medium text-white tabular-nums">
                  {active + 1}/{slides.length}
                </span>
                {active > 0 && (
                  <SlideButton side="left" label={t('social.prevSlide')} onClick={() => onActive(active - 1)} />
                )}
                {active < slides.length - 1 && (
                  <SlideButton side="right" label={t('social.nextSlide')} onClick={() => onActive(active + 1)} />
                )}
              </>
            )}
          </div>
        )}
        <div className="relative flex items-center gap-4 px-3 pt-3 pb-2">
          <HeartIcon className="size-6" />
          <CommentIcon className="size-6" />
          <SendIcon className="size-6" />
          {slides.length > 1 && (
            <span className="absolute left-1/2 flex -translate-x-1/2 gap-1">
              {slides.map((slide, index) => (
                <span
                  key={slide.url}
                  className={`size-1.5 rounded-full ${index === active ? 'bg-info' : 'bg-base-content/25'}`}
                />
              ))}
            </span>
          )}
          <BookmarkIcon className="ml-auto size-6" />
        </div>
        <Clamped lines="line-clamp-2" className="px-3" more={t('social.preview.more')} moreClass="sv-muted">
          <span className="mr-1.5 font-semibold">storvify</span>
          {text}
        </Clamped>
        <p className="sv-muted px-3 pt-1 pb-3 text-[12px]">{when}</p>
      </article>
    );
  }

  return (
    <article className="overflow-hidden rounded-box bg-base-100 text-[15px]">
      <header className="flex items-center gap-2.5 px-3 pt-3">
        <Avatar />
        <span className="leading-tight">
          <span className="block font-semibold">Storvify</span>
          <span className="sv-muted flex items-center gap-1 text-[13px]">
            {when} · <LanguageIcon className="size-3" />
          </span>
        </span>
        <MoreIcon className="ml-auto size-5" />
      </header>
      <Clamped lines="line-clamp-5" className="px-3 py-3" more={t('social.preview.seeMore')} moreClass="font-semibold">
        {text}
      </Clamped>
      {slides.length === 0 ? (
        <Empty label={t('social.preview.noMedia')} />
      ) : slides.length === 1 ? (
        <div className="bg-base-300" style={{ aspectRatio: clampRatio(ratio) }}>
          <Media slide={slides[0]!} onRatio={setRatio} className="h-full w-full object-cover" />
        </div>
      ) : (
        <FacebookGrid slides={slides} />
      )}
      <footer className="sv-muted mx-3 flex justify-between border-t border-base-300 py-1.5 text-[13px] font-medium whitespace-nowrap">
        <FacebookAction icon={<LikeIcon className="size-5" />} label={t('social.preview.like')} />
        <FacebookAction icon={<CommentIcon className="size-5" />} label={t('social.preview.comment')} />
        <FacebookAction icon={<ShareIcon className="size-5" />} label={t('social.preview.share')} />
      </footer>
    </article>
  );
}

// Teksten afkortes som i feedet; "mere" vises kun, når den faktisk er afkortet.
function Clamped({
  lines,
  className,
  more,
  moreClass,
  children,
}: {
  lines: string;
  className: string;
  more: string;
  moreClass: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) setCut(el.scrollHeight > el.clientHeight + 1);
  }, [children]);
  return (
    <div className={className}>
      <p ref={ref} className={`break-words whitespace-pre-line ${expanded ? '' : lines}`}>
        {children}
      </p>
      {cut && !expanded && (
        <button type="button" onClick={() => setExpanded(true)} className={moreClass}>
          {more}
        </button>
      )}
    </div>
  );
}

function SlideButton({ side, label, onClick }: { side: 'left' | 'right'; label: string; onClick: () => void }) {
  const Icon = side === 'left' ? ChevronLeftIcon : ChevronRightIcon;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`absolute top-1/2 ${side === 'left' ? 'left-2' : 'right-2'} grid size-7 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-black`}
    >
      <Icon className="size-4" />
    </button>
  );
}

function FacebookAction({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <span className="flex items-center gap-1.5 px-1 py-1.5">
      {icon}
      {label}
    </span>
  );
}

// Facebooks gitter til flere billeder: 2 side om side, 3 med ét stort øverst,
// 4 i to rækker, og fra 5 to øverst og tre nederst med "+N" på det sidste.
function FacebookGrid({ slides }: { slides: Slide[] }) {
  const n = slides.length;
  const shown = slides.slice(0, Math.min(n, 5));
  const span = (index: number) => {
    if (n === 3) return index === 0 ? 'col-span-6 aspect-[2/1]' : 'col-span-3 aspect-square';
    if (n >= 5) return index < 2 ? 'col-span-3 aspect-square' : 'col-span-2 aspect-square';
    return 'col-span-3 aspect-square';
  };
  return (
    <div className="grid grid-cols-6 gap-0.5">
      {shown.map((slide, index) => (
        <div key={slide.url} className={`relative bg-base-300 ${span(index)}`}>
          <Media slide={slide} className="h-full w-full object-cover" />
          {index === 4 && n > 5 && (
            <span className="absolute inset-0 grid place-items-center bg-black/50 text-2xl font-semibold text-white">
              +{n - 5}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
