import type { CSSProperties, ReactNode } from 'react';
import { useI18n } from '../i18n/i18n';

// Skeletter, der ligner det indhold, der er på vej, i stedet for "Henter …".
// De er dekorative; skærmlæsere hører kun teksten i Loading.

function Bone({ className, style }: { className: string; style?: CSSProperties }) {
  return <span aria-hidden style={style} className={`skeleton block rounded-lg bg-base-300 ${className}`} />;
}

/** Ramme om et skelet: siger "Henter …" til skærmlæsere og markerer området som optaget. */
export function Loading({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">{t('support.loading')}</span>
      {children}
    </div>
  );
}

function CardBones({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-box border border-base-300 bg-base-200 p-5 sm:p-7 ${className}`}>{children}</div>;
}

/** Fire tal og to grafer, som på Overblik. */
export function OverviewSkeleton() {
  return (
    <Loading>
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <CardBones key={i} className="space-y-3">
              <Bone className="h-3 w-24" />
              <Bone className="h-9 w-20" />
              <Bone className="h-3 w-32" />
            </CardBones>
          ))}
        </div>
        <div className="grid gap-4 xl:grid-cols-5">
          <CardBones className="space-y-5 xl:col-span-3">
            <Bone className="h-5 w-40" />
            <div className="flex h-52 items-end gap-2">
              {[35, 50, 45, 60, 55, 70, 65, 80, 75, 90, 85, 95].map((height, i) => (
                <Bone key={i} className="flex-1 rounded-b-none" style={{ height: `${height}%` }} />
              ))}
            </div>
          </CardBones>
          <CardBones className="space-y-6 xl:col-span-2">
            <Bone className="h-5 w-48" />
            {[100, 45].map((width, i) => (
              <div key={i} className="space-y-2">
                <Bone className="h-4 w-full" />
                <Bone className="h-3" style={{ width: `${width}%` }} />
              </div>
            ))}
          </CardBones>
        </div>
      </div>
    </Loading>
  );
}

/** Rækker som i listen over henvendelser og feedback. */
export function RowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Loading>
      <ul className="divide-y divide-base-300 overflow-hidden rounded-box border border-base-300 bg-base-200">
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} className="space-y-2.5 px-4 py-4 sm:px-5">
            <div className="flex items-center justify-between gap-3">
              <Bone className="h-4 w-40" />
              <Bone className="h-3 w-12" />
            </div>
            <Bone className="h-3.5 w-full" />
            <Bone className="h-3.5 w-3/4" />
            <div className="flex gap-1.5 pt-0.5">
              <Bone className="h-6 w-16 rounded-selector" />
              <Bone className="h-6 w-14 rounded-selector" />
            </div>
          </li>
        ))}
      </ul>
    </Loading>
  );
}

/** Kortene i fotobiblioteket: fotoet og starten af beskrivelsen. */
export function PhotoGridSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <Loading>
      <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-box border border-base-300 bg-base-200">
            <Bone className="aspect-[4/5] w-full rounded-none" />
            <div className="space-y-2 px-4 py-3">
              <Bone className="h-3.5 w-full" />
              <Bone className="h-3.5 w-2/3" />
            </div>
          </div>
        ))}
      </div>
    </Loading>
  );
}

/** Forhåndsvisningen af et opslag, mens AI'en laver det: profil, billede og tekst. */
export function PostPreviewSkeleton() {
  return (
    <Loading>
      <div className="overflow-hidden rounded-box bg-base-100">
        <div className="flex items-center gap-2.5 px-3 py-2.5">
          <Bone className="size-8 rounded-full" />
          <Bone className="h-3.5 w-24" />
        </div>
        <Bone className="aspect-[4/5] w-full rounded-none" />
        <div className="space-y-2 px-3 py-3">
          <Bone className="h-3.5 w-full" />
          <Bone className="h-3.5 w-4/5" />
          <Bone className="h-3 w-24" />
        </div>
      </div>
    </Loading>
  );
}

/** En åben samtale: top, bobler skiftevis til venstre og højre, og svarfeltet. */
export function ConversationSkeleton() {
  return (
    <Loading>
      <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-box border border-base-300 bg-base-200">
        <div className="shrink-0 space-y-3 border-b border-base-300 px-4 py-4 sm:px-6">
          <div className="flex gap-2">
            <Bone className="h-6 w-16 rounded-selector" />
            <Bone className="h-6 w-20 rounded-selector" />
          </div>
          <Bone className="h-7 w-2/3" />
          <Bone className="h-4 w-1/2" />
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden px-4 py-5 sm:px-6">
          <Bone className="h-24 w-3/5 self-start rounded-[20px]" />
          <Bone className="h-32 w-2/3 self-end rounded-[20px]" />
          <Bone className="h-20 w-1/2 self-start rounded-[20px]" />
        </div>
        <div className="shrink-0 border-t border-base-300 p-3 sm:p-4">
          <Bone className="h-36 w-full rounded-[20px]" />
        </div>
      </div>
    </Loading>
  );
}

/** Tallene og emnerne øverst på Feedback og listen under. */
export function FeedbackSkeleton() {
  return (
    <Loading>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-baseline gap-3 rounded-box border border-base-300 bg-base-200 px-6 py-5">
              <Bone className="h-9 w-10" />
              <Bone className="h-4 w-24" />
            </div>
          ))}
        </div>
        <CardBones className="grid gap-x-12 gap-y-3 lg:grid-cols-2">
          {[90, 60, 50, 35, 25, 15].map((width, i) => (
            <div key={i} className="grid grid-cols-[7.5rem_1fr] items-center gap-3">
              <Bone className="h-3.5 w-20" />
              <Bone className="h-2.5" style={{ width: `${width}%` }} />
            </div>
          ))}
        </CardBones>
        <RowsSkeleton rows={4} />
      </div>
    </Loading>
  );
}

/** DeepL-linjen, dækningstabellen og de første spørgsmål. */
export function QuestionsSkeleton() {
  return (
    <Loading>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Bone className="h-9 w-64" />
            <Bone className="h-4 w-80 max-w-full" />
          </div>
          <Bone className="h-12 w-44 rounded-field" />
        </div>
        <Bone className="h-16 w-full rounded-box" />
        <CardBones className="space-y-2">
          <Bone className="mb-4 h-5 w-28" />
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="grid grid-cols-[10rem_repeat(10,minmax(0,1fr))] gap-1">
              <Bone className="h-8" />
              {Array.from({ length: 10 }, (_, j) => (
                <Bone key={j} className="h-8 rounded-[10px]" />
              ))}
            </div>
          ))}
        </CardBones>
        <CardBones className="space-y-5">
          <Bone className="h-12 w-full rounded-[var(--radius-input)]" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <Bone className="h-4 w-3/4" />
              <Bone className="h-3.5 w-1/2" />
            </div>
          ))}
        </CardBones>
      </div>
    </Loading>
  );
}
