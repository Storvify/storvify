import { ApiError, useAdminConsents, useApiClient, useCampaigns, useSavePostGroup, useTranslatePost } from '@storvify/api-client';
import {
  POST_CAPTION_MAX,
  POST_SLOTS,
  PostPlatformSchema,
  PostProfileSchema,
  SOCIAL_MEDIA_BUCKET,
  SocialMediaMimeSchema,
  type AdminPost,
  type PostPlatform,
  type PostProfile,
} from '@storvify/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { useI18n } from '../i18n/i18n';
import { supabase } from '../lib/supabase';
import { useScrollLock } from '../lib/use-scroll-lock';
import { DatePicker } from './date-picker';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleCheckIcon,
  CircleIcon,
  CloseIcon,
  FacebookIcon,
  ImagePlusIcon,
  InstagramIcon,
  TrashIcon,
  WarningIcon,
} from './icons';
import { PostPreview, type Slide } from './post-preview';
import { softButton } from './support-parts';
import { TimePicker } from './time-picker';

// Dag og klokkeslæt i browserens tid (vi sidder i Danmark) <-> ISO.
const pad = (n: number) => String(n).padStart(2, '0');
export function localDay(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function localTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes() - (date.getMinutes() % 5))}`;
}

// Billeder, Instagram ikke tager. De laves om til JPEG i browseren før upload.
const CONVERT_TO_JPEG = ['image/png', 'image/webp'];

// Instagram og Facebook tager højst 10 billeder i ét opslag (SavePostSchema).
const MAX_SLIDES = 10;

/** Tegner billedet på hvid baggrund (PNG kan være gennemsigtig) og gemmer det som JPEG. */
async function toJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2d context');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No JPEG'))), 'image/jpeg', 0.9),
  );
}

/** Om klokkeslættet ligger i et af de faste tidsrum (POST_SLOTS). */
export function inSlot(time: string): boolean {
  return POST_SLOTS.some((slot) => time >= slot.from && time <= slot.to);
}

/** Opslagets medier som en liste: en karrusel giver flere, ellers ét. */
function initialSlides(post: AdminPost): Slide[] {
  if (post.carouselUrls) return post.carouselUrls.map((url) => ({ url, type: 'image' }));
  return [{ url: post.mediaUrl, type: post.mediaType === 'video' ? 'video' : 'image' }];
}

const PLATFORM_ICON = { instagram: InstagramIcon, facebook: FacebookIcon } as const;

// Valgt: tonet flade og flueben. Fravalgt: dæmpet med en tom cirkel.
export const toggleChip =
  'flex h-11 items-center gap-2 rounded-full bg-base-300/60 px-4 text-[15px] text-base-content/55 transition-colors hover:text-base-content aria-pressed:bg-primary aria-pressed:font-medium aria-pressed:text-primary-content disabled:opacity-50';

/** Tekst og medie til én profil. id: rækken, hvis udgaven er gemt. */
type Draft = { id: string | null; caption: string; slides: Slide[]; status: AdminPost['status'] | null; lastError: string | null };

const EMPTY: Draft = { id: null, caption: '', slides: [], status: null, lastError: null };

function draftOf(post: AdminPost | undefined): Draft {
  return post
    ? { id: post.id, caption: post.caption, slides: initialSlides(post), status: post.status, lastError: post.lastError }
    : EMPTY;
}

/**
 * Opret eller ret et opslag på den danske og/eller den engelske profil. Hver
 * udgave har sin tekst og sine billeder (flere giver en karrusel) eller én
 * video; tidspunkt, platforme, bog og kampagne er fælles. Ved siden af vises
 * opslaget, som det ser ud i feedet. "Gem kladde" og "Godkend" gemmer begge
 * udgaver; kun godkendte udgives. En udgivet udgave vises kun.
 */
export function PostEditor({
  posts,
  day,
  onClose,
}: {
  // Udgaverne i opslagets gruppe (siblingsOf). Tom: et nyt opslag.
  posts: AdminPost[];
  // Dagen, et nyt opslag starter på ("YYYY-MM-DD").
  day: string;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const api = useApiClient();
  const save = useSavePostGroup();
  const translate = useTranslatePost();
  const consents = useAdminConsents();
  const campaignList = useCampaigns();
  // De fælles felter læses fra den første udgave; de er ens i en gruppe.
  const lead = posts[0] ?? null;
  const start = lead ? new Date(lead.scheduledAt) : null;

  const [drafts, setDrafts] = useState<Record<PostProfile, Draft>>(() => ({
    da: draftOf(posts.find((p) => p.profile === 'da')),
    en: draftOf(posts.find((p) => p.profile === 'en')),
  }));
  const [profiles, setProfiles] = useState<PostProfile[]>(() => (posts.length ? posts.map((p) => p.profile) : ['da']));
  const [tab, setTab] = useState<PostProfile>(profiles[0]!);
  const [on, setOn] = useState(start ? localDay(start) : day);
  const [time, setTime] = useState(start ? localTime(start) : '07:00');
  const [platforms, setPlatforms] = useState<PostPlatform[]>(lead?.platforms ?? ['instagram', 'facebook']);
  // Billedet, der vises i forhåndsvisningen og er markeret i listen.
  const [active, setActive] = useState(0);
  const [view, setView] = useState<PostPlatform>('instagram');
  const [bookId, setBookId] = useState(lead?.bookId ?? '');
  const [campaignId, setCampaignId] = useState(lead?.campaignId ?? '');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(false);
  const { caption, slides } = drafts[tab];
  const setCaption = (next: string) => setDrafts((all) => ({ ...all, [tab]: { ...all[tab], caption: next } }));
  const setSlidesFor = (profile: PostProfile, next: Slide[]) =>
    setDrafts((all) => ({ ...all, [profile]: { ...all[profile], slides: next } }));
  const setSlides = (next: Slide[]) => setSlidesFor(tab, next);
  const published = (profile: PostProfile) => drafts[profile].status === 'published';
  // Udgaven på fanen er udgivet: kun til at læse. Er alle udgivet, er hele opslaget det.
  const readOnly = published(tab);
  const allPublished = posts.length > 0 && profiles.every(published);
  const missing = (profile: PostProfile) => !drafts[profile].caption.trim() || drafts[profile].slides.length === 0;
  const ready = profiles.every((profile) => !missing(profile));
  const books = (consents.data?.items ?? []).filter((consent) => !consent.revokedAt);
  // Kampagner, der ikke er slut, og den, opslaget allerede hører til.
  const campaigns = (campaignList.data?.items ?? []).filter(
    (campaign) => campaign.endsOn >= localDay(new Date()) || campaign.id === lead?.campaignId,
  );
  const isVideo = slides[0]?.type === 'video';
  // Forhåndsvisningen følger de valgte platforme.
  const shown = platforms.includes(view) ? view : (platforms[0] ?? 'instagram');
  useScrollLock();

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Filen sendes direkte til Storage med en signeret URL fra api'en.
  async function uploadOne(file: File): Promise<Slide> {
    const convert = CONVERT_TO_JPEG.includes(file.type);
    const mimeType = convert ? 'image/jpeg' : SocialMediaMimeSchema.safeParse(file.type).data;
    if (!mimeType) throw new Error('Unsupported file');
    const body = convert ? await toJpeg(file) : file;
    const target = await api.admin.social.upload({ mimeType });
    const { error } = await supabase.storage
      .from(SOCIAL_MEDIA_BUCKET)
      .uploadToSignedUrl(target.path, target.token, body, { contentType: mimeType });
    if (error) throw error;
    return { url: target.publicUrl, type: target.mediaType === 'video' ? 'video' : 'image' };
  }

  // En video står altid alene og erstatter alt. Billeder lægges i karrusellen,
  // men erstatter en video. Ud over 10 billeder springes resten over.
  async function upload(files: File[]) {
    const video = files.find((file) => file.type.startsWith('video/'));
    const keep = video || isVideo ? [] : slides;
    const picked = video ? [video] : files.slice(0, MAX_SLIDES - keep.length);
    if (picked.length === 0) return;
    // Billederne lander på den udgave, de blev valgt til, selv om fanen skiftes.
    const target = tab;
    setUploading(true);
    setUploadError(false);
    let next = keep;
    try {
      for (const file of picked) {
        next = [...next, await uploadOne(file)];
        setSlidesFor(target, next);
      }
    } catch {
      setUploadError(true);
    } finally {
      setSlidesFor(target, next);
      setActive(keep.length > 0 ? keep.length : 0);
      setUploading(false);
    }
  }

  function move(index: number, by: -1 | 1) {
    const next = [...slides];
    [next[index], next[index + by]] = [next[index + by]!, next[index]!];
    setSlides(next);
    setActive(index + by);
  }

  function remove(index: number) {
    setSlides(slides.filter((_, i) => i !== index));
    setActive((current) => Math.max(0, Math.min(current, slides.length - 2)));
  }

  function toggleProfile(profile: PostProfile) {
    const next = profiles.includes(profile) ? profiles.filter((p) => p !== profile) : [...profiles, profile];
    // Ordnet som PostProfileSchema, så dansk altid står først.
    const ordered = PostProfileSchema.options.filter((p) => next.includes(p));
    setProfiles(ordered);
    setActive(0);
    setTab(profiles.includes(profile) ? ordered[0]! : profile);
  }

  function submit(status: 'draft' | 'approved') {
    if (!ready) return;
    save.mutate(
      {
        status,
        scheduledAt: new Date(`${on}T${time}:00`).toISOString(),
        platforms,
        bookId: bookId || null,
        campaignId: campaignId || null,
        variants: profiles.map((profile) => {
          const draft = drafts[profile];
          const carousel = draft.slides.length > 1;
          return {
            id: draft.id,
            profile,
            caption: draft.caption.trim(),
            mediaUrl: draft.slides[0]!.url,
            mediaType: carousel ? 'carousel' : draft.slides[0]!.type,
            carouselUrls: carousel ? draft.slides.map((slide) => slide.url) : null,
          };
        }),
        // En fravalgt udgave, der er gemt, slettes.
        removeIds: PostProfileSchema.options.flatMap((profile) => {
          const id = drafts[profile].id;
          return !profiles.includes(profile) && id ? [id] : [];
        }),
      },
      { onSuccess: onClose },
    );
  }

  function translateCaption() {
    if (drafts.en.caption.trim() && !window.confirm(t('social.translateReplace'))) return;
    translate.mutate(drafts.da.caption, {
      onSuccess: ({ text }) => setDrafts((all) => ({ ...all, en: { ...all.en, caption: text } })),
    });
  }

  const conflict = save.error instanceof ApiError && save.error.status === 409;
  const when = t('social.preview.when', {
    day: new Date(`${on}T12:00:00`).toLocaleDateString(locale === 'da' ? 'da-DK' : 'en-GB', {
      day: 'numeric',
      month: 'short',
    }),
    time,
  });
  const canAdd = !readOnly && (isVideo || slides.length < MAX_SLIDES);
  const tile = 'aspect-square w-28 shrink-0 overflow-hidden rounded-box bg-base-300';
  const overlayButton =
    'btn btn-circle btn-xs size-7 border-0 bg-base-100/85 backdrop-blur hover:bg-base-100 disabled:opacity-0';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <div className="sv-overlay absolute inset-0" onClick={onClose} />
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          submit('approved');
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="post-title"
        className="relative flex max-h-[92dvh] w-full flex-col rounded-t-box border border-base-300 bg-base-200 shadow-[0_25px_50px_-12px_var(--sv-shadow)] sm:max-w-5xl sm:rounded-box"
      >
        <header className="flex items-start justify-between gap-4 px-5 pt-6 pb-4 sm:px-8 sm:pt-8">
          <div className="space-y-1">
            <h2 id="post-title" className="text-2xl font-bold">
              {t(lead ? 'social.edit' : 'social.new')}
            </h2>
            {drafts[tab].status && <p className="sv-muted text-[15px]">{t(`social.status.${drafts[tab].status}`)}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('editor.close')}
            className="btn btn-circle shrink-0 border-0 bg-base-300 hover:bg-base-300/70"
          >
            <CloseIcon className="size-5" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid lg:grid-cols-[minmax(0,1fr)_380px]">
            <fieldset disabled={allPublished} className="min-w-0 space-y-6 px-5 pt-2 pb-6 sm:px-8">
              <div className="space-y-2">
                <span id="post-profiles" className="block font-medium">
                  {t('social.profiles')}
                </span>
                <div role="group" aria-labelledby="post-profiles" className="flex flex-wrap gap-2">
                  {PostProfileSchema.options.map((profile) => {
                    const selected = profiles.includes(profile);
                    const Mark = selected ? CircleCheckIcon : CircleIcon;
                    return (
                      <button
                        key={profile}
                        type="button"
                        aria-pressed={selected}
                        // Mindst én profil. En udgivet udgave kan ikke fravælges.
                        disabled={published(profile) || (selected && profiles.length === 1)}
                        onClick={() => toggleProfile(profile)}
                        className={toggleChip}
                      >
                        {t(`social.profileName.${profile}`)}
                        <Mark className="size-5" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {profiles.length > 1 && (
                <div role="tablist" aria-label={t('social.profiles')} className="flex gap-1 border-b border-base-300">
                  {profiles.map((profile) => (
                    <button
                      key={profile}
                      type="button"
                      role="tab"
                      aria-selected={tab === profile}
                      onClick={() => {
                        setTab(profile);
                        setActive(0);
                      }}
                      className="-mb-px flex items-center gap-2 border-b-2 border-transparent px-4 py-2 text-[15px] text-base-content/60 transition-colors hover:text-base-content aria-selected:border-primary aria-selected:font-medium aria-selected:text-base-content"
                    >
                      {t(`social.profileName.${profile}`)}
                      {missing(profile) && (
                        <WarningIcon className="size-4 text-warning" aria-label={t('social.variantMissing')} />
                      )}
                    </button>
                  ))}
                </div>
              )}

              {drafts[tab].status === 'failed' && drafts[tab].lastError && (
                <p role="alert" className="flex gap-2 rounded-box bg-error/10 p-3 text-[15px]">
                  <WarningIcon className="mt-0.5 size-5 shrink-0" />
                  {drafts[tab].lastError}
                </p>
              )}

              {tab === 'en' && !readOnly && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={softButton}
                    // Teksten kan citere bogen, og DeepL må gemme det, der sendes.
                    disabled={!!bookId || !drafts.da.caption.trim() || translate.isPending}
                    title={bookId ? t('social.translateNoBook') : undefined}
                    onClick={translateCaption}
                  >
                    {translate.isPending && <span className="loading loading-spinner loading-sm" />}
                    {t('social.translate')}
                  </button>
                  <button
                    type="button"
                    className={softButton}
                    disabled={drafts.da.slides.length === 0 || uploading}
                    onClick={() => setSlidesFor('en', drafts.da.slides)}
                  >
                    {t('social.sameMedia')}
                  </button>
                  {bookId && <p className="sv-muted w-full text-[14px]">{t('social.translateNoBook')}</p>}
                  {translate.isError && <p className="w-full text-[14px] text-error">{t('support.error')}</p>}
                </div>
              )}

              <div className="space-y-2">
                <span className="flex justify-between font-medium">
                  {t('social.media')}
                  {slides.length > 1 && (
                    <span className="sv-muted text-[14px] tabular-nums">
                      {t('social.slideCount', { count: slides.length })}
                    </span>
                  )}
                </span>
                <div className="flex gap-3 overflow-x-auto pb-1">
                  {slides.map((slide, index) => (
                    <div key={slide.url} className={`${tile} group relative`}>
                      <button
                        type="button"
                        onClick={() => setActive(index)}
                        aria-label={t('social.showSlide', { n: index + 1 })}
                        aria-current={slides.length > 1 && index === active}
                        className="block size-full rounded-box outline-offset-2 aria-[current=true]:outline-2 aria-[current=true]:outline-primary"
                      >
                        {slide.type === 'video' ? (
                          <video src={slide.url} muted className="size-full object-cover" />
                        ) : (
                          <img src={slide.url} alt="" className="size-full object-cover" />
                        )}
                      </button>
                      {slides.length > 1 && (
                        <span className="pointer-events-none absolute top-1.5 left-1.5 grid size-6 place-items-center rounded-full bg-base-100/85 text-[12px] font-semibold tabular-nums">
                          {index + 1}
                        </span>
                      )}
                      {!readOnly && (
                        // Vises ved hover og fokus; altid på små skærme uden hover.
                        <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                          {slides.length > 1 ? (
                            <button
                              type="button"
                              aria-label={t('social.moveLeft')}
                              disabled={index === 0}
                              onClick={() => move(index, -1)}
                              className={overlayButton}
                            >
                              <ChevronLeftIcon className="size-4" />
                            </button>
                          ) : (
                            <span />
                          )}
                          <button
                            type="button"
                            aria-label={t('social.removeSlide')}
                            onClick={() => remove(index)}
                            className={`${overlayButton} hover:text-error`}
                          >
                            <TrashIcon className="size-4" />
                          </button>
                          {slides.length > 1 ? (
                            <button
                              type="button"
                              aria-label={t('social.moveRight')}
                              disabled={index === slides.length - 1}
                              onClick={() => move(index, 1)}
                              className={overlayButton}
                            >
                              <ChevronRightIcon className="size-4" />
                            </button>
                          ) : (
                            <span />
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                  {canAdd && (
                    <label
                      className={`sv-muted flex shrink-0 cursor-pointer items-center justify-center rounded-box bg-base-300/60 text-center text-[14px] leading-tight transition-colors hover:bg-base-300 hover:text-base-content ${slides.length === 0 ? 'h-40 w-full flex-row gap-3' : 'aspect-square w-28 flex-col gap-2 p-2'} ${uploading ? 'pointer-events-none opacity-60' : ''}`}
                    >
                      {uploading ? (
                        <span className="loading loading-spinner loading-md" />
                      ) : (
                        <ImagePlusIcon className="size-7" />
                      )}
                      {t(slides.length === 0 ? 'social.addMedia' : isVideo ? 'social.replaceMedia' : 'social.addMore')}
                      <input
                        type="file"
                        multiple
                        accept={[...SocialMediaMimeSchema.options, ...CONVERT_TO_JPEG].join(',')}
                        className="sr-only"
                        onChange={(event) => {
                          const files = [...(event.target.files ?? [])];
                          if (files.length > 0) void upload(files);
                          event.target.value = '';
                        }}
                      />
                    </label>
                  )}
                </div>
                <p className={`text-[14px] ${uploadError ? 'text-error' : 'sv-muted'}`}>
                  {t(uploadError ? 'social.uploadError' : 'social.mediaHint')}
                </p>
              </div>

              <label className="block space-y-2">
                <span className="flex justify-between font-medium">
                  {t('social.caption')}
                  <span className="sv-muted text-[14px] tabular-nums">
                    {caption.length}/{POST_CAPTION_MAX}
                  </span>
                </span>
                <textarea
                  required
                  disabled={readOnly}
                  maxLength={POST_CAPTION_MAX}
                  value={caption}
                  onChange={(event) => setCaption(event.target.value)}
                  rows={7}
                  className="textarea w-full"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="post-day" className="block font-medium">
                    {t('social.day')}
                  </label>
                  <DatePicker id="post-day" value={on} onChange={setOn} />
                </div>
                <div className="space-y-2">
                  <label htmlFor="post-time" className="block font-medium">
                    {t('social.time')}
                  </label>
                  <TimePicker id="post-time" value={time} onChange={setTime} />
                </div>
              </div>
              {!inSlot(time) && (
                <p className="sv-muted flex gap-2 text-[14px]">
                  <WarningIcon className="mt-0.5 size-4 shrink-0" />
                  {t('social.outsideSlot')}
                </p>
              )}

              <div className="space-y-2">
                <span id="post-platforms" className="block font-medium">
                  {t('social.platforms')}
                </span>
                <div role="group" aria-labelledby="post-platforms" className="flex flex-wrap gap-2">
                  {PostPlatformSchema.options.map((platform) => {
                    const selected = platforms.includes(platform);
                    const Icon = PLATFORM_ICON[platform];
                    const Mark = selected ? CircleCheckIcon : CircleIcon;
                    return (
                      <button
                        key={platform}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setPlatforms((current) =>
                            selected ? current.filter((p) => p !== platform) : [...current, platform],
                          )
                        }
                        className={toggleChip}
                      >
                        <Icon className="size-5" />
                        {t(`social.platform.${platform}`)}
                        <Mark className="size-5" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block space-y-2">
                <span className="block font-medium">{t('social.book')}</span>
                <select value={bookId} onChange={(event) => setBookId(event.target.value)} className="select w-full">
                  <option value="">{t('social.noBook')}</option>
                  {/* Bogen i et ældre opslag, hvis samtykke siden er trukket tilbage. */}
                  {lead?.bookId && !books.some((b) => b.bookId === lead.bookId) && (
                    <option value={lead.bookId}>{lead.bookTitle}</option>
                  )}
                  {books.map((consent) => (
                    <option key={consent.id} value={consent.bookId}>
                      {consent.bookTitle}
                    </option>
                  ))}
                </select>
                <span className="sv-muted block text-[14px]">{t('social.bookHint')}</span>
              </label>

              <label className="block space-y-2">
                <span className="block font-medium">{t('social.campaign')}</span>
                <select value={campaignId} onChange={(event) => setCampaignId(event.target.value)} className="select w-full">
                  <option value="">{t('social.noCampaign')}</option>
                  {campaigns.map((campaign) => (
                    <option key={campaign.id} value={campaign.id}>
                      {campaign.title}
                    </option>
                  ))}
                </select>
              </label>
            </fieldset>

            <aside className="space-y-3 self-start border-t border-base-300 px-5 py-6 sm:px-8 lg:sticky lg:top-0 lg:border-t-0 lg:pt-2 lg:pr-8 lg:pl-0">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">{t('social.preview')}</span>
                {platforms.length > 1 && (
                  <div role="tablist" className="flex rounded-full bg-base-300/60 p-1">
                    {platforms.map((platform) => {
                      const Icon = PLATFORM_ICON[platform];
                      return (
                        <button
                          key={platform}
                          type="button"
                          role="tab"
                          aria-selected={shown === platform}
                          aria-label={t(`social.platform.${platform}`)}
                          onClick={() => setView(platform)}
                          className="grid size-8 place-items-center rounded-full text-base-content/55 transition-colors hover:text-base-content aria-selected:bg-base-100 aria-selected:text-base-content"
                        >
                          <Icon className="size-4" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <PostPreview
                key={`${tab}-${shown}`}
                platform={shown}
                slides={slides}
                caption={caption}
                when={when}
                active={Math.min(active, Math.max(0, slides.length - 1))}
                onActive={setActive}
              />
            </aside>
          </div>
        </div>

        {!allPublished && (
          <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-base-300 px-5 py-4 sm:px-8">
            {save.isError && (
              <p role="alert" className="mr-auto text-[14px] text-error">
                {t(conflict ? 'social.noConsent' : 'support.error')}
              </p>
            )}
            <button
              type="button"
              className={softButton}
              disabled={save.isPending || uploading || !ready || platforms.length === 0}
              onClick={() => submit('draft')}
            >
              {t('social.saveDraft')}
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={save.isPending || uploading || !ready || platforms.length === 0}
            >
              {save.isPending && <span className="loading loading-spinner loading-sm" />}
              {t('social.approve')}
            </button>
          </footer>
        )}
      </form>
    </div>
  );
}
