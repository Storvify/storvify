import { useApiClient, useChangeStockPhoto, useStockPhotos } from '@storvify/api-client';
import {
  STOCK_PHOTO_DESCRIPTION_MAX,
  pexelsUrlFromFileName,
  SOCIAL_MEDIA_BUCKET,
  StockPhotoSourceSchema,
  type AdminStockPhoto,
  type StockPhotoSource,
} from '@storvify/shared';
import { useRef, useState, type ReactNode } from 'react';
import { Card } from '../components/card';
import {
  ArchiveIcon,
  CloseIcon,
  ExternalLinkIcon,
  PencilIcon,
  PlusIcon,
  RestoreIcon,
  StarIcon,
  TrashIcon,
} from '../components/icons';
import { PhotoGridSkeleton } from '../components/skeleton';
import { LoadState, PageHeader } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { LibraryTabs } from '../components/library-tabs';
import { CONVERT_TO_JPEG, toJpeg } from '../lib/image';
import { useSortable, type SortableProps } from '../lib/use-sortable';

// Alle fotos skaleres ned og gemmes som JPEG før upload, så de er under
// Claudes grænse for billedstørrelse, når workeren beskriver dem.
const MAX_PHOTO_SIDE = 2048;
const PHOTO_QUALITY = 0.88;

// Et valgt foto, der endnu ikke er gemt: vises med sin lokale forhåndsvisning.
interface PendingPhoto {
  key: string;
  preview: string;
}

// Fotobiblioteket: fotos, AI-udkastene lægger bag teksten. Claude foreslår
// beskrivelsen og om der er mennesker på; den, der uploadede, retter.
export function SocialPhotos() {
  const { t } = useI18n();
  const api = useApiClient();
  const list = useStockPhotos();
  const { create, reorder } = useChangeStockPhoto();
  const sortable = useSortable(
    (list.data?.items ?? []).map((p) => p.id),
    (ids) => reorder.mutate(ids),
  );
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  // Kilden vælges i dialogen før filerne, hver gang; der er intet standardvalg.
  const [source, setSource] = useState<StockPhotoSource | ''>('');
  // Sat af sig selv for iStock (købte fotos), men kan altid ændres.
  const [premium, setPremium] = useState(false);
  const [filter, setFilter] = useState<StockPhotoSource | 'all'>('all');
  const [pending, setPending] = useState<PendingPhoto[]>([]);
  const [failed, setFailed] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [onlyPremium, setOnlyPremium] = useState(false);

  // Alle valgte fotos gemmes i ét hug. Hvert vises som et kort med det samme
  // og bliver til det rigtige kort, når det er gemt; et foto, der fejler,
  // stopper ikke resten. Et filnavn fra Pexels giver kilde og link; ellers
  // får fotoet kilden fra dialogen.
  async function upload(files: File[]) {
    if (input.current) input.current.value = '';
    setFailed(false);
    const queued = files
      .filter((file) => file.type === 'image/jpeg' || CONVERT_TO_JPEG.includes(file.type))
      .map((file) => ({ file, key: crypto.randomUUID(), preview: URL.createObjectURL(file) }));
    setPending((p) => [...queued.map(({ key, preview }) => ({ key, preview })), ...p]);
    for (const { file, key, preview } of queued) {
      try {
        const body = await toJpeg(file, MAX_PHOTO_SIDE, PHOTO_QUALITY);
        const target = await api.admin.social.uploadPhoto({ mimeType: 'image/jpeg' });
        const { error } = await supabase.storage
          .from(SOCIAL_MEDIA_BUCKET)
          .uploadToSignedUrl(target.path, target.token, body, { contentType: 'image/jpeg' });
        if (error) throw error;
        const pexelsUrl = pexelsUrlFromFileName(file.name);
        await create.mutateAsync({
          path: target.path,
          source: pexelsUrl ? 'pexels' : source || 'other',
          isPremium: premium,
          sourceUrl: pexelsUrl,
        });
      } catch {
        setFailed(true);
      } finally {
        setPending((p) => p.filter((x) => x.key !== key));
        URL.revokeObjectURL(preview);
      }
    }
  }

  const items = (list.data?.items ?? []).filter(
    (p) =>
      (showArchived || p.status !== 'archived') &&
      (filter === 'all' || p.source === filter) &&
      (!onlyPremium || p.isPremium),
  );
  return (
    <div className="space-y-6">
      <PageHeader
        tabs={<LibraryTabs />}
        title={t('nav.library')}
        lead={t('social.photosLead')}
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-primary"
              disabled={pending.length > 0}
              onClick={() => {
                setSource('');
                setPremium(false);
                dialog.current?.showModal();
              }}
            >
              <PlusIcon className="size-[18px]" />
              {pending.length > 0
                ? t('photos.uploadingCount', { count: pending.length })
                : t('photos.upload')}
            </button>
            <input
              ref={input}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              hidden
              onChange={(e) => upload([...(e.target.files ?? [])])}
            />
            <dialog ref={dialog} className="modal" aria-labelledby="photo-upload-title">
              <div className="modal-box max-w-sm">
                <h2 id="photo-upload-title" className="text-lg font-bold">
                  {t('photos.uploadFrom')}
                </h2>
                <select
                  className="select mt-4 w-full"
                  value={source}
                  onChange={(e) => {
                    setSource(e.target.value as StockPhotoSource);
                    setPremium(e.target.value === 'istock');
                  }}
                  aria-labelledby="photo-upload-title"
                >
                  <option value="" disabled>
                    {t('photos.chooseSource')}
                  </option>
                  {StockPhotoSourceSchema.options.map((s) => (
                    <option key={s} value={s}>
                      {t(`photos.sources.${s}`)}
                    </option>
                  ))}
                </select>
                <label className="mt-4 flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm"
                    checked={premium}
                    onChange={(e) => setPremium(e.target.checked)}
                  />
                  {t('photos.uploadPremium')}
                </label>
                <p className="sv-muted mt-3 text-sm">{t('photos.pexelsHint')}</p>
                <div className="modal-action">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => dialog.current?.close()}
                  >
                    {t('photos.cancel')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!source}
                    onClick={() => {
                      dialog.current?.close();
                      input.current?.click();
                    }}
                  >
                    {t('photos.chooseFiles')}
                  </button>
                </div>
              </div>
              <form method="dialog" className="modal-backdrop">
                <button type="submit">{t('photos.cancel')}</button>
              </form>
            </dialog>
          </div>
        }
      />
      {failed && (
        <p role="alert" className="text-error">
          {t('photos.uploadFailed')}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <select
          className="select w-auto !border-0 !bg-base-200"
          value={filter}
          onChange={(e) => setFilter(e.target.value as StockPhotoSource | 'all')}
          aria-label={t('photos.filter')}
        >
          <option value="all">{t('photos.allSources')}</option>
          {StockPhotoSourceSchema.options.map((s) => (
            <option key={s} value={s}>
              {t(`photos.sources.${s}`)}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          {t('photos.showArchived')}
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="checkbox"
            checked={onlyPremium}
            onChange={(e) => setOnlyPremium(e.target.checked)}
          />
          {t('photos.onlyPremium')}
        </label>
      </div>
      <LoadState pending={list.isPending} error={list.error} skeleton={<PhotoGridSkeleton />} />
      {list.data &&
        (items.length === 0 && pending.length === 0 ? (
          <Card>
            <p className="sv-muted py-6 text-center">
              {t(filter === 'all' && !onlyPremium ? 'photos.empty' : 'photos.emptyFilter')}
            </p>
          </Card>
        ) : (
          <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pending.map((photo) => (
              <Card key={photo.key} className="overflow-hidden !p-0">
                <PhotoImage src={photo.preview} alt="" status={t('photos.uploading')} />
              </Card>
            ))}
            {items.map((photo) => (
              // Nøglen skifter med serverens værdier, så formen nulstilles, når workeren skriver beskrivelsen.
              <PhotoCard
                key={`${photo.id}-${photo.status}-${photo.description}-${photo.hasPeople}`}
                photo={photo}
                drag={sortable(photo.id)}
              />
            ))}
          </div>
        ))}
    </div>
  );
}

// Kortet viser fotoet og starten af beskrivelsen; Ret åbner felterne i kortet.
// Kortet kan trækkes til en ny plads, undtagen mens det rettes.
function PhotoCard({ photo, drag }: { photo: AdminStockPhoto; drag: SortableProps }) {
  const { t } = useI18n();
  const { update, remove } = useChangeStockPhoto();
  const [editing, setEditing] = useState(false);
  // Fotoet i stort i en modal. Indholdet vises kun, mens den er åben, så det skalerer op hver gang.
  const viewer = useRef<HTMLDialogElement>(null);
  const [viewing, setViewing] = useState(false);
  const [description, setDescription] = useState(photo.description);
  const [hasPeople, setHasPeople] = useState(photo.hasPeople);
  const [source, setSource] = useState<StockPhotoSource>(photo.source);
  const [sourceUrl, setSourceUrl] = useState(photo.sourceUrl ?? '');
  const archived = photo.status === 'archived';
  const save = (status: 'ready' | 'archived', isPremium = photo.isPremium) =>
    update.mutate({
      id: photo.id,
      input: {
        description: description.trim(),
        hasPeople,
        isPremium,
        source,
        sourceUrl: sourceUrl.trim() || null,
        status,
      },
    });
  const cancel = () => {
    setDescription(photo.description);
    setHasPeople(photo.hasPeople);
    setSource(photo.source);
    setSourceUrl(photo.sourceUrl ?? '');
    setEditing(false);
  };
  return (
    <div {...(editing ? {} : drag)}>
      <Card className="overflow-hidden !p-0">
        <PhotoImage
          src={photo.url}
          alt={photo.description}
          onOpen={() => {
            setViewing(true);
            viewer.current?.showModal();
          }}
          status={photo.status === 'describing' ? t('photos.describingStatus') : null}
          label={
            photo.sourceUrl ? (
              <a
                href={photo.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:underline"
              >
                {t(`photos.sources.${photo.source}`)}
                <ExternalLinkIcon className="size-3.5" />
              </a>
            ) : (
              t(`photos.sources.${photo.source}`)
            )
          }
          actions={
            <>
              <button
                type="button"
                // På et premium-foto folder ordet "Premium" ud til venstre for stjernen, når man holder musen over.
                className={`group btn btn-ghost btn-xs min-w-6 gap-0 px-1 ${photo.isPremium ? 'text-warning' : 'text-white'}`}
                disabled={!photo.description || update.isPending}
                aria-label={t(photo.isPremium ? 'photos.unmarkPremium' : 'photos.markPremium')}
                aria-pressed={photo.isPremium}
                onClick={() => save(archived ? 'archived' : 'ready', !photo.isPremium)}
              >
                {photo.isPremium && (
                  <span
                    aria-hidden
                    className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-200 group-hover:mr-1 group-hover:max-w-20 group-hover:opacity-100 group-focus-visible:mr-1 group-focus-visible:max-w-20 group-focus-visible:opacity-100"
                  >
                    {t('photos.premium')}
                  </span>
                )}
                <StarIcon
                  className="size-4 shrink-0"
                  fill={photo.isPremium ? 'currentColor' : 'none'}
                />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-xs btn-square text-white"
                title={t('photos.edit')}
                aria-label={t('photos.edit')}
                onClick={() => setEditing(true)}
              >
                <PencilIcon className="size-4" />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-xs btn-square text-white"
                disabled={!photo.description || update.isPending}
                title={t(archived ? 'photos.restore' : 'photos.archive')}
                aria-label={t(archived ? 'photos.restore' : 'photos.archive')}
                onClick={() => save(archived ? 'ready' : 'archived')}
              >
                {archived ? <RestoreIcon className="size-4" /> : <ArchiveIcon className="size-4" />}
              </button>
              {!photo.inUse && (
                <button
                  type="button"
                  className="btn btn-ghost btn-xs btn-square text-white"
                  disabled={remove.isPending}
                  title={t('photos.delete')}
                  aria-label={t('photos.delete')}
                  onClick={() => remove.mutate(photo.id)}
                >
                  <TrashIcon className="size-4" />
                </button>
              )}
            </>
          }
        />
        {editing ? (
          <div className="space-y-3 p-4">
            {/* Beskrivelsen kan hænge, hvis Claude fejler; så skriver man den selv, og Gem sætter fotoet klar. */}
            {photo.status === 'describing' && (
              <p className="sv-muted text-sm">{t('photos.describing')}</p>
            )}
            <textarea
              className="textarea textarea-sm w-full text-sm leading-relaxed"
              rows={5}
              maxLength={STOCK_PHOTO_DESCRIPTION_MAX}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              aria-label={t('photos.description')}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="checkbox checkbox-sm"
                checked={hasPeople}
                onChange={(e) => setHasPeople(e.target.checked)}
              />
              {t('photos.hasPeople')}
            </label>
            <div className="flex gap-2">
              <select
                className="select select-sm w-auto shrink-0"
                value={source}
                onChange={(e) => setSource(e.target.value as StockPhotoSource)}
                aria-label={t('photos.source')}
              >
                {StockPhotoSourceSchema.options.map((s) => (
                  <option key={s} value={s}>
                    {t(`photos.sources.${s}`)}
                  </option>
                ))}
              </select>
              <input
                className="input input-sm min-w-0 flex-1"
                type="url"
                value={sourceUrl}
                placeholder={t('photos.sourceUrl')}
                aria-label={t('photos.sourceUrl')}
                onChange={(e) => setSourceUrl(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!description.trim() || update.isPending}
                // Gem gendanner ikke et arkiveret foto; det gør knappen på kortet.
                onClick={() => {
                  save(archived ? 'archived' : 'ready');
                  setEditing(false);
                }}
              >
                {t('photos.save')}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={cancel}>
                {t('photos.cancel')}
              </button>
            </div>
          </div>
        ) : (
          <div className="px-4 py-3">
            <p className="sv-muted line-clamp-2 text-sm">{photo.description}</p>
          </div>
        )}
        <dialog
          ref={viewer}
          className="modal"
          aria-label={t('photos.view')}
          onClose={() => setViewing(false)}
        >
          {viewing && (
            <div className="sv-zoom-in relative">
              <img
                src={photo.url}
                alt={photo.description}
                className="max-h-[85vh] max-w-[90vw] rounded-box object-contain"
              />
              <button
                type="button"
                className="btn btn-circle btn-sm absolute right-3 top-3 border-0 bg-black/55 text-white hover:bg-black/70"
                aria-label={t('photos.close')}
                onClick={() => viewer.current?.close()}
              >
                <CloseIcon className="size-4" />
              </button>
            </div>
          )}
          <form method="dialog" className="modal-backdrop">
            <button type="submit">{t('photos.close')}</button>
          </form>
        </dialog>
      </Card>
    </div>
  );
}

// Fotoet med en status ovenpå, mens det uploades, eller Claude skriver teksten.
function PhotoImage({
  src,
  alt,
  status,
  label,
  actions,
  onOpen,
}: {
  src: string;
  alt: string;
  onOpen?: () => void;
  status: string | null;
  label?: ReactNode;
  actions?: ReactNode;
}) {
  // Skelettet står, til fotoet er hentet; et foto fra cachen er klar med det samme.
  const [loaded, setLoaded] = useState(false);
  const image = (
    <img
      ref={(el) => {
        if (el?.complete) setLoaded(true);
      }}
      src={src}
      alt={alt}
      draggable={false}
      onLoad={() => setLoaded(true)}
      onError={() => setLoaded(true)}
      className={`aspect-[4/5] w-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
    />
  );
  return (
    <div className="relative">
      {!loaded && (
        <span aria-hidden className="skeleton absolute inset-0 block rounded-none bg-base-300" />
      )}
      {onOpen ? (
        <button type="button" className="block w-full cursor-zoom-in" onClick={onOpen}>
          {image}
        </button>
      ) : (
        image
      )}
      {label && (
        <span className="absolute left-3 top-3 rounded-selector bg-black/55 px-2 py-0.5 text-xs font-medium text-white">
          {label}
        </span>
      )}
      {actions && (
        <div className="absolute right-2 top-2 z-10 flex gap-0.5 rounded-selector bg-black/55 p-0.5">
          {actions}
        </div>
      )}
      {status && (
        <div
          role="status"
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/55 text-white"
        >
          <span className="loading loading-spinner loading-md" />
          <span className="text-sm font-medium">{status}</span>
        </div>
      )}
    </div>
  );
}
