import { useApiClient, useBrandAssets, useChangeBrandAsset } from '@storvify/api-client';
import {
  BRAND_ASSET_DESCRIPTION_MAX,
  BrandBackgroundSchema,
  BrandMimeTypeSchema,
  BrandPlacementSchema,
  SOCIAL_MEDIA_BUCKET,
  type AdminBrandAsset,
  type BrandAssetKind,
  type BrandBackground,
  type BrandPlacement,
} from '@storvify/shared';
import { useRef, useState, type ReactNode } from 'react';
import { Card } from '../components/card';
import { LibraryTabs } from '../components/library-tabs';
import { ArchiveIcon, PencilIcon, PlusIcon, RestoreIcon } from '../components/icons';
import { RowsSkeleton } from '../components/skeleton';
import { Spaced } from '../components/spaced';
import { badgeClass, FilterChips, LoadState, PageHeader } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { useSortable, type SortableProps } from '../lib/use-sortable';

// En ternet baggrund, så gennemsigtighed og lyse filer kan ses.
const checker =
  'bg-[length:24px_24px] bg-[linear-gradient(45deg,#0001_25%,transparent_25%,transparent_75%,#0001_75%),linear-gradient(45deg,#0001_25%,transparent_25%,transparent_75%,#0001_75%)] [background-position:0_0,12px_12px]';

/** Logoer eller elementer: upload med beskrivelse, baggrund og placering. */
export function BrandLibrary({ kind }: { kind: BrandAssetKind }) {
  const { t } = useI18n();
  const api = useApiClient();
  const list = useBrandAssets();
  const { create, reorder } = useChangeBrandAsset();
  // Logoer og elementer har hver deres rækkefølge.
  const sortable = useSortable(
    (list.data?.items ?? []).filter((a) => a.kind === kind).map((a) => a.id),
    (ids) => reorder.mutate(ids),
  );
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [description, setDescription] = useState('');
  const [background, setBackground] = useState<BrandBackground>('any');
  const [placement, setPlacement] = useState<BrandPlacement>('accent');
  const [uploading, setUploading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [shownOn, setShownOn] = useState<'light' | 'dark' | undefined>();

  // Alle valgte filer får beskrivelsen, baggrunden og placeringen fra dialogen.
  async function upload(files: File[]) {
    if (input.current) input.current.value = '';
    setFailed(false);
    setUploading(true);
    for (const file of files) {
      const mime = BrandMimeTypeSchema.safeParse(file.type);
      if (!mime.success) continue;
      try {
        const mimeType = mime.data;
        const target = await api.admin.social.uploadBrandAsset({ mimeType });
        const { error } = await supabase.storage
          .from(SOCIAL_MEDIA_BUCKET)
          .uploadToSignedUrl(target.path, target.token, file, { contentType: mimeType });
        if (error) throw error;
        await create.mutateAsync({
          path: target.path,
          kind,
          description: description.trim(),
          background,
          placement: kind === 'element' ? placement : null,
        });
      } catch {
        setFailed(true);
      }
    }
    setUploading(false);
  }

  const items = (list.data?.items ?? []).filter(
    (a) =>
      a.kind === kind &&
      (showArchived || a.status !== 'archived') &&
      // En fil til begge baggrunde hører med under både lys og mørk.
      (!shownOn || a.background === shownOn || a.background === 'any'),
  );
  return (
    <div className="space-y-6">
      <PageHeader
        tabs={<LibraryTabs />}
        title={t('nav.library')}
        lead={t(kind === 'logo' ? 'library.logosLead' : 'library.elementsLead')}
        action={
          <>
            <button
              type="button"
              className="btn btn-primary"
              disabled={uploading}
              onClick={() => {
                setDescription('');
                setBackground('any');
                setPlacement('accent');
                dialog.current?.showModal();
              }}
            >
              <PlusIcon className="size-[18px]" />
              {t(uploading ? 'library.uploading' : 'library.upload')}
            </button>
            <input
              ref={input}
              type="file"
              accept={BrandMimeTypeSchema.options.join(',')}
              multiple
              hidden
              onChange={(e) => upload([...(e.target.files ?? [])])}
            />
            <dialog ref={dialog} className="modal" aria-labelledby="brand-upload-title">
              <div className="modal-box max-w-sm space-y-4">
                <h2 id="brand-upload-title" className="text-lg font-bold">
                  {t('library.upload')}
                </h2>
                <p className="sv-muted text-sm">{t('library.fileHint')}</p>
                <AssetFields
                  kind={kind}
                  description={description}
                  background={background}
                  placement={placement}
                  onDescription={setDescription}
                  onBackground={setBackground}
                  onPlacement={setPlacement}
                />
                <div className="modal-action">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => dialog.current?.close()}
                  >
                    {t('library.cancel')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!description.trim()}
                    onClick={() => {
                      dialog.current?.close();
                      input.current?.click();
                    }}
                  >
                    {t('library.chooseFiles')}
                  </button>
                </div>
              </div>
              <form method="dialog" className="modal-backdrop">
                <button type="submit">{t('library.cancel')}</button>
              </form>
            </dialog>
          </>
        }
      />
      {failed && (
        <p role="alert" className="text-error">
          {t('library.uploadFailed')}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <FilterChips
          label={t('library.background')}
          value={shownOn}
          onChange={setShownOn}
          options={[
            { value: undefined, label: t('library.all') },
            { value: 'light' as const, label: t('library.background.light') },
            { value: 'dark' as const, label: t('library.background.dark') },
          ]}
        />
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          {t('library.showArchived')}
        </label>
      </div>
      <LoadState pending={list.isPending} error={list.error} skeleton={<RowsSkeleton />} />
      {list.data &&
        (items.length === 0 ? (
          <Card>
            <p className="sv-muted py-6 text-center">
              {t(kind === 'logo' ? 'library.emptyLogos' : 'library.emptyElements')}
            </p>
          </Card>
        ) : (
          <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((asset) => (
              <AssetCard
                key={`${asset.id}-${asset.status}-${asset.description}`}
                asset={asset}
                drag={sortable(asset.id)}
              />
            ))}
          </div>
        ))}
    </div>
  );
}

function AssetFields(props: {
  kind: BrandAssetKind;
  description: string;
  background: BrandBackground;
  placement: BrandPlacement;
  onDescription: (v: string) => void;
  onBackground: (v: BrandBackground) => void;
  onPlacement: (v: BrandPlacement) => void;
}): ReactNode {
  const { t } = useI18n();
  return (
    <div className="space-y-3">
      <label className="block space-y-1">
        <span className="font-medium">{t('library.description')}</span>
        <input
          className="input w-full"
          maxLength={BRAND_ASSET_DESCRIPTION_MAX}
          value={props.description}
          onChange={(e) => props.onDescription(e.target.value)}
        />
      </label>
      <label className="block space-y-1">
        <span className="font-medium">{t('library.background')}</span>
        <select
          className="select w-full"
          value={props.background}
          onChange={(e) => props.onBackground(e.target.value as BrandBackground)}
        >
          {BrandBackgroundSchema.options.map((b) => (
            <option key={b} value={b}>
              {t(`library.background.${b}`)}
            </option>
          ))}
        </select>
      </label>
      {props.kind === 'element' && (
        <label className="block space-y-1">
          <span className="font-medium">{t('library.placement')}</span>
          <select
            className="select w-full"
            value={props.placement}
            onChange={(e) => props.onPlacement(e.target.value as BrandPlacement)}
          >
            {BrandPlacementSchema.options.map((p) => (
              <option key={p} value={p}>
                {t(`library.placement.${p}`)}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

// Kortet viser filen på en ternet baggrund; Ret åbner felterne i kortet.
// Det kan trækkes til en ny plads, undtagen mens det rettes.
function AssetCard({ asset, drag }: { asset: AdminBrandAsset; drag: SortableProps }) {
  const { t } = useI18n();
  const { update } = useChangeBrandAsset();
  const [editing, setEditing] = useState(false);
  const [description, setDescription] = useState(asset.description);
  const [background, setBackground] = useState(asset.background);
  const [placement, setPlacement] = useState<BrandPlacement>(asset.placement ?? 'accent');
  const archived = asset.status === 'archived';
  const save = (status: 'ready' | 'archived') =>
    update.mutate({
      id: asset.id,
      input: {
        description: description.trim(),
        background,
        placement: asset.kind === 'element' ? placement : null,
        status,
      },
    });
  return (
    <div {...(editing ? {} : drag)}>
      <Card className="space-y-3 overflow-hidden !p-0">
        {/* Fladen har det tema, filen er lavet til, så den kan ses uanset adminens. */}
        <div
          data-theme={asset.background === 'any' ? undefined : asset.background}
          className={`relative flex aspect-[4/3] items-center justify-center bg-base-200 p-6 text-base-content ${checker}`}
        >
          <img
            src={asset.url}
            alt={asset.description}
            draggable={false}
            className="max-h-full max-w-full object-contain"
          />
          {/* Filtypen står i stien (brand/<uuid>.png|svg). */}
          <span className={`${badgeClass} absolute left-3 top-3 bg-base-100 font-medium`}>
            {new URL(asset.url).pathname.endsWith('.svg') ? 'SVG' : 'PNG'}
          </span>
        </div>
        <div className="space-y-3 px-4 pb-4">
          {editing ? (
            <>
              <AssetFields
                kind={asset.kind}
                description={description}
                background={background}
                placement={placement}
                onDescription={setDescription}
                onBackground={setBackground}
                onPlacement={setPlacement}
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!description.trim() || update.isPending}
                  onClick={() => {
                    save(archived ? 'archived' : 'ready');
                    setEditing(false);
                  }}
                >
                  {t('library.save')}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setEditing(false)}
                >
                  {t('library.cancel')}
                </button>
              </div>
            </>
          ) : (
            <>
              <p>{asset.description}</p>
              <p className="sv-muted text-[14px]">
                <Spaced>
                  {t(`library.background.${asset.background}`)}
                  {asset.placement && t(`library.placement.${asset.placement}`)}
                  {archived && t('library.archived')}
                </Spaced>
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setEditing(true)}
                >
                  <PencilIcon className="size-4" />
                  {t('library.edit')}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={update.isPending}
                  onClick={() => save(archived ? 'ready' : 'archived')}
                >
                  {archived ? (
                    <RestoreIcon className="size-4" />
                  ) : (
                    <ArchiveIcon className="size-4" />
                  )}
                  {t(archived ? 'library.restore' : 'library.archive')}
                </button>
              </div>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
