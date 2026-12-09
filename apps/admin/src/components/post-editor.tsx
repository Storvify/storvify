import {
  hasStatus,
  useAdminConsents,
  useAdminPosts,
  useAiDraft,
  useApiClient,
  useCampaigns,
  useSavePostGroup,
  useStartAiDraft,
  useTranslatePost,
} from '@storvify/api-client';
import {
  AI_DRAFT_IDEA_MAX,
  POST_CAPTION_MAX,
  POST_CAROUSEL_MAX,
  AiDraftFormatSchema,
  POST_SLOTS,
  PostPlatformSchema,
  PostProfileSchema,
  SOCIAL_MEDIA_BUCKET,
  SocialMediaMimeSchema,
  suggestSlot,
  type AdminPost,
  type AiDraft,
  type AiDraftFormat,
  type LocalTime,
  type PostPlatform,
  type PostProfile,
} from '@storvify/shared';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useI18n } from '../i18n/i18n';
import { clearAiDraft, parkAiDraft, useElapsed, type ParkedAiDraft } from '../lib/ai-draft-job';
import { supabase } from '../lib/supabase';
import { useScrollLock } from '../lib/use-scroll-lock';
import { localDay } from '../lib/dates';
import { CONVERT_TO_JPEG, toJpeg } from '../lib/image';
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
  SparklesIcon,
  TranslateIcon,
  TrashIcon,
  WarningIcon,
} from './icons';
import { PostPreview, type Slide } from './post-preview';
import { PostPreviewSkeleton } from './skeleton';
import { MutationError, softButton, toggleChip } from './support-parts';
import { TimePicker } from './time-picker';
import { Spaced } from './spaced';

// Klokkeslæt i browserens tid (vi sidder i Danmark), rundet ned til fem minutter.
const pad = (n: number) => String(n).padStart(2, '0');
function localTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes() - (date.getMinutes() % 5))}`;
}

// Dagen n dage efter day ("YYYY-MM-DD"), i browserens tid.
function addLocalDays(day: string, n: number): string {
  const date = new Date(`${day}T12:00:00`);
  date.setDate(date.getDate() + n);
  return localDay(date);
}

/** Om klokkeslættet ligger i et af de faste tidsrum (POST_SLOTS). */
export function inSlot(time: string): boolean {
  return POST_SLOTS.some((slot) => time >= slot.from && time <= slot.to);
}

/** Opslagets medier som en liste: en karrusel giver flere, ellers ét. */
function initialSlides(post: Pick<AdminPost, 'carouselUrls' | 'mediaUrl' | 'mediaType'>): Slide[] {
  if (post.carouselUrls) return post.carouselUrls.map((url) => ({ url, type: 'image' }));
  return [{ url: post.mediaUrl, type: post.mediaType === 'video' ? 'video' : 'image' }];
}

const PLATFORM_ICON = { instagram: InstagramIcon, facebook: FacebookIcon } as const;

// Fanerække som i tab-header: valgt fane har den tonede flade.
const modeTab =
  'inline-flex h-10 items-center gap-2 rounded-full px-4 text-[15px] text-base-content/72 transition-colors hover:text-base-content aria-checked:bg-primary/15 aria-checked:font-medium aria-checked:text-base-content';

/** Tekst og medie til én profil. id: rækken, hvis udgaven er gemt. */
type Draft = { id: string | null; caption: string; slides: Slide[]; status: AdminPost['status'] | null; lastError: string | null };

const EMPTY: Draft = { id: null, caption: '', slides: [], status: null, lastError: null };

function draftOf(post: AdminPost | undefined): Draft {
  return post
    ? { id: post.id, caption: post.caption, slides: initialSlides(post), status: post.status, lastError: post.lastError }
    : EMPTY;
}

const sameSlides = (a: Slide[], b: Slide[]) => a.length === b.length && a.every((slide, i) => slide.url === b[i]!.url);

/**
 * Opret eller ret et opslag. Dansk er hovedudgaven; den engelske profil slås
 * til med en kontakt og får sin egen tekst. Billederne (flere giver en
 * karrusel) eller én video deles, til man vælger andre til engelsk; AI-udkast
 * har deres egne med engelsk tekst på. Tidspunkt, platforme, bog og kampagne
 * er fælles, og de tre sidste står under "Flere valg". Ved siden af vises
 * opslaget, som det ser ud i feedet. "Gem kladde" og "Godkend" gemmer begge
 * udgaver; kun godkendte udgives. En udgivet udgave vises kun.
 *
 * Ældre opslag kun på engelsk vises med den engelske udgave som hovedudgave.
 */
export function PostEditor({
  posts,
  day,
  time: startTime,
  onClose,
  idea,
  resume,
}: {
  // Udgaverne i opslagets gruppe (siblingsOf). Tom: et nyt opslag.
  posts: AdminPost[];
  // Dagen, et nyt opslag starter på ("YYYY-MM-DD").
  day: string;
  // Klokkeslættet, et nyt opslag starter på ("HH:MM"), fx der, man klikkede i kalenderen.
  time?: string;
  onClose: () => void;
  // En idé fra Idébanken, et nyt opslag bygger på (Lav opslag).
  idea?: { id: string; body: string };
  // Et AI-forslag, der blev lavet videre, efter editoren var lukket (ai-draft-job).
  resume?: ParkedAiDraft;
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
  const daPost = posts.find((p) => p.profile === 'da');
  const enPost = posts.find((p) => p.profile === 'en');

  const [drafts, setDrafts] = useState<Record<PostProfile, Draft>>(() => ({ da: draftOf(daPost), en: draftOf(enPost) }));
  const [profiles, setProfiles] = useState<PostProfile[]>(() =>
    posts.length ? PostProfileSchema.options.filter((p) => posts.some((post) => post.profile === p)) : ['da'],
  );
  // Engelsk bruger de danske billeder, medmindre den gemte udgave har sine egne.
  const [sameMedia, setSameMedia] = useState(
    () => !daPost || !enPost || sameSlides(initialSlides(daPost), initialSlides(enPost)),
  );
  const [on, setOn] = useState(start ? localDay(start) : day);
  const [time, setTime] = useState(start ? localTime(start) : (startTime ?? '07:00'));
  const [platforms, setPlatforms] = useState<PostPlatform[]>(lead?.platforms ?? ['instagram', 'facebook']);
  const [bookId, setBookId] = useState(lead?.bookId ?? '');
  const [campaignId, setCampaignId] = useState(lead?.campaignId ?? '');
  // "Flere valg" står åben, når noget af det er valgt om.
  const [more, setMore] = useState(() => !!lead && (!!lead.bookId || !!lead.campaignId || lead.platforms.length < 2));
  // Udgaven og billedet, forhåndsvisningen viser, og platformen den vises på.
  const [preview, setPreview] = useState<PostProfile>(profiles[0]!);
  const [active, setActive] = useState(0);
  const [view, setView] = useState<PostPlatform>('instagram');
  // Udgaven, der uploades til, eller som en upload fejlede for.
  const [uploading, setUploading] = useState<PostProfile | null>(null);
  const [uploadError, setUploadError] = useState<PostProfile | null>(null);
  // Sat, når man har prøvet at gemme; så vises det, der mangler.
  const [tried, setTried] = useState(false);
  // Et nyt opslag starter med AI; et gemt opslag rettes som i dag.
  const isNew = posts.length === 0;
  const [mode, setMode] = useState<'ai' | 'upload'>(isNew ? 'ai' : 'upload');
  const [ideaText, setIdeaText] = useState(resume?.ideaText ?? idea?.body ?? '');
  const [format, setFormat] = useState<AiDraftFormat>(resume?.format ?? 'auto');
  const [jobId, setJobId] = useState<string | null>(resume?.jobId ?? null);
  const [startedAt, setStartedAt] = useState<number | null>(resume?.startedAt ?? null);
  const elapsed = useElapsed(startedAt);
  // Et genåbnet job hører nu til editoren; lukkes den igen, parkeres det igen.
  useEffect(() => {
    if (resume) clearAiDraft();
  }, [resume]);
  const [applied, setApplied] = useState<string | null>(null);
  // Det seneste forslag, editoren er fyldt ud med.
  const [ai, setAi] = useState<AiDraft | null>(null);
  // Når forslaget er lavet, foldes idéen sammen, så forslaget får fokus.
  const [ideaOpen, setIdeaOpen] = useState(true);
  const startAi = useStartAiDraft();
  const aiStatus = useAiDraft(jobId);
  // De planlagte opslag de næste 3 uger, til "Næste ledige tid".
  const today = localDay(new Date());
  const planned = useAdminPosts({
    from: new Date(`${today}T00:00:00`).toISOString(),
    to: new Date(`${addLocalDays(today, 21)}T00:00:00`).toISOString(),
  });
  const taken: LocalTime[] = (planned.data?.items ?? [])
    .filter((p) => p.status !== 'rejected' && !posts.some((own) => own.id === p.id))
    .map((p) => ({ day: localDay(new Date(p.scheduledAt)), time: localTime(new Date(p.scheduledAt)) }));
  const aiRunning = startAi.isPending || (!!jobId && (aiStatus.isPending || aiStatus.data?.state === 'running'));
  const aiFailed = aiStatus.data?.state === 'failed' ? aiStatus.data.reason : null;
  const aiExpired = hasStatus(aiStatus.error, 404);

  // Hovedudgaven står øverst; den engelske under kontakten.
  const main: PostProfile = profiles.includes('da') ? 'da' : 'en';
  const english = main === 'da' && profiles.includes('en');
  const slidesOf = (profile: PostProfile) => (profile === 'en' && english && sameMedia ? drafts.da.slides : drafts[profile].slides);
  const published = (profile: PostProfile) => drafts[profile].status === 'published';
  const allPublished = posts.length > 0 && profiles.every(published);
  const missingText = (profile: PostProfile) => !drafts[profile].caption.trim();
  const missingMedia = (profile: PostProfile) => slidesOf(profile).length === 0;
  const ready = platforms.length > 0 && profiles.every((p) => !missingText(p) && !missingMedia(p));
  const books = (consents.data?.items ?? []).filter((consent) => !consent.revokedAt);
  // Kampagner, der ikke er slut, og den, opslaget allerede hører til.
  const campaigns = (campaignList.data?.items ?? []).filter(
    (campaign) => campaign.endsOn >= localDay(new Date()) || campaign.id === lead?.campaignId,
  );
  const shownProfile = profiles.includes(preview) ? preview : main;
  const previewSlides = slidesOf(shownProfile);
  // Forhåndsvisningen følger de valgte platforme.
  const shown = platforms.includes(view) ? view : (platforms[0] ?? 'instagram');
  useScrollLock();

  // Det, der kan gå tabt: er noget ændret siden editoren åbnede, spørges der, før den lukkes.
  const snapshot = JSON.stringify({ drafts, profiles, sameMedia, on, time, platforms, bookId, campaignId, ideaText });
  const [initial] = useState(snapshot);
  const dirty = !allPublished && snapshot !== initial;
  const [confirming, setConfirming] = useState(false);
  // Lukkes editoren, mens AI'en arbejder, laves forslaget videre og kan åbnes fra admin.
  const parkable = !!jobId && aiRunning;
  function park() {
    parkAiDraft({ jobId: jobId!, startedAt: startedAt ?? Date.now(), ideaText, format, idea, day: on, time });
    onClose();
  }
  const requestClose = () => (parkable ? park() : dirty ? setConfirming(true) : onClose());

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      if (confirming) setConfirming(false);
      else if (parkable) park();
      else if (dirty) setConfirming(true);
      else onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const setCaption = (profile: PostProfile, next: string) =>
    setDrafts((all) => ({ ...all, [profile]: { ...all[profile], caption: next } }));
  const setSlides = (profile: PostProfile, next: Slide[]) =>
    setDrafts((all) => ({ ...all, [profile]: { ...all[profile], slides: next } }));
  const show = (profile: PostProfile, index = 0) => {
    setPreview(profile);
    setActive(index);
  };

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
  async function upload(profile: PostProfile, files: File[]) {
    const current = drafts[profile].slides;
    const video = files.find((file) => file.type.startsWith('video/'));
    const keep = video || current[0]?.type === 'video' ? [] : current;
    const picked = video ? [video] : files.slice(0, POST_CAROUSEL_MAX - keep.length);
    if (picked.length === 0) return;
    setUploading(profile);
    setUploadError(null);
    let next = keep;
    try {
      for (const file of picked) {
        next = [...next, await uploadOne(file)];
        setSlides(profile, next);
      }
    } catch {
      setUploadError(profile);
    } finally {
      setSlides(profile, next);
      show(profile, keep.length > 0 ? keep.length : 0);
      setUploading(null);
    }
  }

  function move(profile: PostProfile, index: number, by: -1 | 1) {
    const next = [...drafts[profile].slides];
    [next[index], next[index + by]] = [next[index + by]!, next[index]!];
    setSlides(profile, next);
    show(profile, index + by);
  }

  function remove(profile: PostProfile, index: number) {
    const slides = drafts[profile].slides;
    setSlides(profile, slides.filter((_, i) => i !== index));
    show(profile, Math.max(0, Math.min(active, slides.length - 2)));
  }

  function toggleEnglish(next: boolean) {
    setProfiles(next ? ['da', 'en'] : ['da']);
    show(next ? 'en' : 'da');
  }

  function suggestTime(from: string) {
    const now = new Date();
    const slot = suggestSlot(from, { day: localDay(now), time: localTime(now) }, taken);
    setOn(slot.day);
    setTime(slot.time);
  }

  function generate() {
    startAi.mutate(
      { idea: ideaText.trim(), ideaId: idea?.id ?? null, format },
      {
        onSuccess: ({ jobId: id }) => {
          setJobId(id);
          setStartedAt(Date.now());
        },
      },
    );
  }

  // Hver udgave har sin egen grafik (teksten står på den), så engelsk får sine egne medier.
  function applyDraft(draft: AiDraft) {
    setAi(draft);
    setIdeaOpen(false);
    setDrafts((all) => {
      const next = { ...all };
      for (const variant of draft.variants) {
        next[variant.profile] = { ...all[variant.profile], caption: variant.caption, slides: initialSlides(variant) };
      }
      return next;
    });
    const chosen = PostProfileSchema.options.filter((p) => draft.variants.some((v) => v.profile === p));
    setProfiles(chosen);
    setSameMedia(chosen.length < 2);
    setBookId(draft.bookId ?? '');
    setCampaignId(draft.campaignId ?? '');
    suggestTime(on);
    show(chosen[0]!);
  }

  // Et færdigt forslag fylder editoren ud én gang pr. job (justeres under visningen, ikke i en effekt).
  if (jobId && applied !== jobId && aiStatus.data?.state === 'done') {
    setApplied(jobId);
    applyDraft(aiStatus.data.draft);
  }

  function submit(status: 'draft' | 'approved') {
    setTried(true);
    if (!ready) {
      if (platforms.length === 0) setMore(true);
      return;
    }
    save.mutate(
      {
        status,
        scheduledAt: new Date(`${on}T${time}:00`).toISOString(),
        platforms,
        bookId: bookId || null,
        campaignId: campaignId || null,
        ideaId: isNew ? (idea?.id ?? null) : undefined,
        variants: profiles.map((profile) => {
          const aiVariant = ai?.variants.find((v) => v.profile === profile);
          const draft = drafts[profile];
          const slides = slidesOf(profile);
          const carousel = slides.length > 1;
          return {
            id: draft.id,
            profile,
            caption: draft.caption.trim(),
            mediaUrl: slides[0]!.url,
            mediaType: carousel ? 'carousel' : slides[0]!.type,
            carouselUrls: carousel ? slides.map((slide) => slide.url) : null,
            // Fotoet og originalgrafikken følger kun med, hvis grafikken stadig er AI'ens.
            ...(aiVariant && slides[0]!.url === aiVariant.mediaUrl
              ? { photoId: ai!.photoId, uneditedMediaUrl: aiVariant.uneditedMediaUrl }
              : {}),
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
      onSuccess: ({ text }) => {
        setCaption('en', text);
        show('en');
      },
    });
  }

  const conflict = hasStatus(save.error, 409);
  const when = t('social.preview.when', {
    day: new Date(`${on}T12:00:00`).toLocaleDateString(locale === 'da' ? 'da-DK' : 'en-GB', {
      day: 'numeric',
      month: 'short',
    }),
    time,
  });
  const bookTitle = books.find((b) => b.bookId === bookId)?.bookTitle ?? (bookId === lead?.bookId ? lead?.bookTitle : null);
  const campaignTitle = campaigns.find((c) => c.id === campaignId)?.title;
  const summary = [
    platforms.length
      ? new Intl.ListFormat(locale, { type: 'conjunction' }).format(platforms.map((p) => t(`social.platform.${p}`)))
      : t('social.noPlatform'),
    bookTitle ?? t('social.noBook'),
    campaignTitle ?? t('social.noCampaign'),
  ];
  const failures = profiles.filter((p) => drafts[p].status === 'failed' && drafts[p].lastError);
  const tile = 'aspect-square w-28 shrink-0 overflow-hidden rounded-box bg-base-300';
  const overlayButton =
    'btn btn-circle btn-xs size-7 border-0 bg-base-100/85 backdrop-blur hover:bg-base-100 disabled:opacity-0';
  const segment =
    'grid size-8 place-items-center rounded-full text-base-content/55 transition-colors hover:text-base-content aria-selected:bg-base-100 aria-selected:text-base-content';

  // Billederne til en udgave: miniaturer, der kan flyttes og fjernes, og et felt til at vælge flere.
  function mediaField(profile: PostProfile, label: string) {
    const slides = drafts[profile].slides;
    const readOnly = published(profile);
    const isVideo = slides[0]?.type === 'video';
    const canAdd = !readOnly && (isVideo || slides.length < POST_CAROUSEL_MAX);
    const busy = uploading === profile;
    const need = tried && missingMedia(profile);
    return (
      <div className="space-y-2">
        <span className="flex justify-between font-medium">
          {label}
          {slides.length > 1 && (
            <span className="sv-muted text-[14px] tabular-nums">{t('social.slideCount', { count: slides.length })}</span>
          )}
        </span>
        <div className="flex gap-3 overflow-x-auto pb-1">
          {slides.map((slide, index) => (
            <div key={slide.url} className={`${tile} group relative`}>
              <button
                type="button"
                onClick={() => show(profile, index)}
                aria-label={t('social.showSlide', { n: index + 1 })}
                aria-current={slides.length > 1 && shownProfile === profile && index === active}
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
                      onClick={() => move(profile, index, -1)}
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
                    onClick={() => remove(profile, index)}
                    className={`${overlayButton} hover:text-error`}
                  >
                    <TrashIcon className="size-4" />
                  </button>
                  {slides.length > 1 ? (
                    <button
                      type="button"
                      aria-label={t('social.moveRight')}
                      disabled={index === slides.length - 1}
                      onClick={() => move(profile, index, 1)}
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
              className={`sv-muted flex shrink-0 cursor-pointer items-center justify-center rounded-box bg-base-300/60 text-center text-[14px] leading-tight transition-colors hover:bg-base-300 hover:text-base-content ${slides.length === 0 ? 'h-32 w-full flex-row gap-3' : 'aspect-square w-28 flex-col gap-2 p-2'} ${busy ? 'pointer-events-none opacity-60' : ''} ${need ? 'ring-2 ring-error ring-inset' : ''}`}
            >
              {busy ? <span className="loading loading-spinner loading-md" /> : <ImagePlusIcon className="size-7" />}
              {t(slides.length === 0 ? 'social.addMedia' : isVideo ? 'social.replaceMedia' : 'social.addMore')}
              <input
                type="file"
                multiple
                accept={[...SocialMediaMimeSchema.options, ...CONVERT_TO_JPEG].join(',')}
                className="sr-only"
                onChange={(event) => {
                  const files = [...(event.target.files ?? [])];
                  if (files.length > 0) void upload(profile, files);
                  event.target.value = '';
                }}
              />
            </label>
          )}
        </div>
        <p className={`text-[14px] ${uploadError === profile || need ? 'text-error' : 'sv-muted'}`}>
          {t(uploadError === profile ? 'social.uploadError' : need ? 'social.needMedia' : 'social.mediaHint')}
        </p>
      </div>
    );
  }

  // Teksten til en udgave. Fokus i feltet viser udgaven i forhåndsvisningen.
  function captionField(profile: PostProfile, label: string, extra?: ReactNode) {
    const caption = drafts[profile].caption;
    const need = tried && missingText(profile);
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={`post-caption-${profile}`} className="font-medium">
            {label}
          </label>
          <span className="flex items-center gap-3">
            {extra}
            <span className="sv-muted text-[14px] tabular-nums">
              {caption.length}/{POST_CAPTION_MAX}
            </span>
          </span>
        </div>
        <textarea
          id={`post-caption-${profile}`}
          disabled={published(profile)}
          maxLength={POST_CAPTION_MAX}
          value={caption}
          aria-invalid={need || undefined}
          onFocus={() => shownProfile !== profile && show(profile)}
          onChange={(event) => setCaption(profile, event.target.value)}
          rows={profile === main ? 6 : 5}
          // Feltets egen kantfarve (index.css) vinder over daisys textarea-error.
          className={`textarea w-full ${need ? 'border-error!' : ''}`}
        />
        {need && <p className="text-[14px] text-error">{t('social.needCaption')}</p>}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <div className="sv-overlay absolute inset-0" onClick={requestClose} />
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          if (isNew && mode === 'ai' && !ai) return;
          submit('approved');
        }}
        noValidate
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
            {drafts[main].status && <p className="sv-muted text-[15px]">{t(`social.status.${drafts[main].status}`)}</p>}
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label={t('editor.close')}
            className="btn btn-circle shrink-0 border-0 bg-base-300 hover:bg-base-300/70"
          >
            <CloseIcon className="size-5" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid lg:grid-cols-[minmax(0,1fr)_380px]">
            <fieldset disabled={allPublished || aiRunning} className="min-w-0 space-y-6 px-5 pt-2 pb-6 sm:px-8">
              {failures.map((profile) => (
                <p key={profile} role="alert" className="flex gap-2 rounded-box bg-error/10 p-3 text-[15px]">
                  <WarningIcon className="mt-0.5 size-5 shrink-0" />
                  <span>
                    {profiles.length > 1 && <span className="font-medium">{t(`social.profileName.${profile}`)}: </span>}
                    {drafts[profile].lastError}
                  </span>
                </p>
              ))}

              {isNew && (
                <div role="radiogroup" aria-label={t('social.new')} className="inline-flex rounded-full bg-base-200 p-1">
                  {(['ai', 'upload'] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={mode === option}
                      onClick={() => setMode(option)}
                      className={modeTab}
                    >
                      {option === 'ai' ? <SparklesIcon className="size-4" /> : <ImagePlusIcon className="size-4" />}
                      {t(option === 'ai' ? 'social.ai.mode' : 'social.ai.upload')}
                    </button>
                  ))}
                </div>
              )}

              {isNew && mode === 'ai' && (
                <div className="space-y-4 rounded-box border border-base-300 bg-base-100 p-4">
                  {ai && !aiRunning && (
                    <button
                      type="button"
                      aria-expanded={ideaOpen}
                      aria-controls="ai-idea-panel"
                      onClick={() => setIdeaOpen((open) => !open)}
                      className="flex w-full items-center gap-2 rounded-lg text-left"
                    >
                      <ChevronRightIcon className={`size-5 shrink-0 transition-transform ${ideaOpen ? 'rotate-90' : ''}`} />
                      <span className="shrink-0 font-medium">{t('social.ai.ideaShort')}</span>
                      {!ideaOpen && <span className="sv-muted min-w-0 truncate text-[14px]">{ideaText}</span>}
                    </button>
                  )}
                  {(!ai || aiRunning || ideaOpen) && (<div id="ai-idea-panel" className="space-y-4">
                  <div className="space-y-2">
                    <label htmlFor="ai-idea" className={ai && !aiRunning ? 'sr-only' : 'block font-medium'}>
                      {t('social.ai.idea')}
                    </label>
                    <textarea
                      id="ai-idea"
                      rows={3}
                      maxLength={AI_DRAFT_IDEA_MAX}
                      value={ideaText}
                      onChange={(event) => setIdeaText(event.target.value)}
                      className="textarea w-full"
                    />
                  </div>
                  <div role="group" aria-label={t('social.ai.format')} className="flex flex-wrap gap-2">
                    {AiDraftFormatSchema.options.map((option) => (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={format === option}
                        onClick={() => setFormat(option)}
                        className={toggleChip}
                      >
                        {t(`social.ai.format.${option}`)}
                      </button>
                    ))}
                  </div>
                  {/* Før forslaget står knappen i bunden som hovedhandlingen; bagefter er et nyt forslag en sekundær handling her. */}
                  {(ai || aiRunning) && (
                    <div className="flex flex-wrap items-center gap-3">
                      {ai && (
                        <button
                          type="button"
                          className={`${softButton} btn-sm`}
                          disabled={!ideaText.trim() || aiRunning}
                          onClick={generate}
                        >
                          {aiRunning ? <span className="loading loading-spinner loading-sm" /> : <SparklesIcon className="size-4" />}
                          {t(aiFailed || aiExpired || aiStatus.isError || startAi.isError ? 'social.ai.retry' : 'social.ai.again')}
                        </button>
                      )}
                      {aiRunning && (
                        <div role="status" className="text-[14px]">
                          <p className="flex items-center gap-2 font-medium">
                            <span className="skeleton skeleton-text">{t('social.ai.working')}</span>
                            <span className="sv-muted tabular-nums">{elapsed}</span>
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                  </div>)}
                  {(startAi.isError || (aiStatus.isError && !aiExpired)) && (
                    <p role="alert" className="text-[14px] text-error">{t('social.ai.statusError')}</p>
                  )}
                  {aiFailed && (
                    <p role="alert" className="text-[14px] text-error">
                      {t('social.ai.failed', { reason: aiFailed })}
                    </p>
                  )}
                  {aiExpired && <p role="alert" className="text-[14px] text-error">{t('social.ai.expired')}</p>}
                  {ai && ai.editsRejected + ai.editsFailed > 0 && (
                    <p className="sv-muted text-[14px]">{t('social.ai.originalPhoto')}</p>
                  )}
                </div>
              )}

              {(mode === 'upload' || ai) && (<>
              {mediaField(main, t('social.media'))}
              {captionField(main, t(main === 'da' ? 'social.danishText' : 'social.englishText'))}

              {main === 'da' && (
                <div className="space-y-5 rounded-box border border-base-300 bg-base-100 p-4">
                  <label className="flex cursor-pointer items-center justify-between gap-4">
                    <span className="font-medium">{t('social.alsoEnglish')}</span>
                    <input
                      type="checkbox"
                      className="toggle"
                      checked={english}
                      // En udgivet engelsk udgave kan ikke fravælges.
                      disabled={published('en')}
                      onChange={(event) => toggleEnglish(event.target.checked)}
                    />
                  </label>
                  {english && (
                    <>
                      {captionField(
                        'en',
                        t('social.englishText'),
                        !published('en') && (
                          <button
                            type="button"
                            className={`${softButton} btn-sm`}
                            // Teksten kan citere bogen, og DeepL må gemme det, der sendes.
                            disabled={!!bookId || !drafts.da.caption.trim() || translate.isPending}
                            title={bookId ? t('social.translateNoBook') : undefined}
                            onClick={translateCaption}
                          >
                            {translate.isPending ? (
                              <span className="loading loading-spinner loading-sm" />
                            ) : (
                              <TranslateIcon className="size-4" />
                            )}
                            {t('social.translate')}
                          </button>
                        ),
                      )}
                      {bookId && !published('en') && <p className="sv-muted text-[14px]">{t('social.translateNoBook')}</p>}
                      <MutationError show={translate.isError} />
                      {sameMedia ? (
                        <p className="sv-muted text-[14px]">
                          {t('social.sameMediaNote')}{' '}
                          {!published('en') && (
                            <button type="button" className="link" onClick={() => setSameMedia(false)}>
                              {t('social.otherMedia')}
                            </button>
                          )}
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {mediaField('en', t('social.englishMedia'))}
                          {!published('en') && (
                            <button
                              type="button"
                              className="link text-[14px]"
                              onClick={() => {
                                setSameMedia(true);
                                show('en');
                              }}
                            >
                              {t('social.sameMedia')}
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
              </>)}

              {/* Opslaget først: dato og tid vælges, når der er indhold. */}
              {(mode === 'upload' || ai) && (
              <div className="space-y-2">
                <label htmlFor="post-day" className="block font-medium">
                  {t('social.when')}
                </label>
                <div className="grid gap-2 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                  <DatePicker id="post-day" value={on} onChange={setOn} />
                  <label htmlFor="post-time" className="sr-only">
                    {t('social.time')}
                  </label>
                  <TimePicker id="post-time" value={time} onChange={setTime} />
                </div>
                {!allPublished && (
                  <button type="button" className="link text-[14px]" onClick={() => suggestTime(on)}>
                    {t('social.nextSlot')}
                  </button>
                )}
                {!inSlot(time) && (
                  <p className="sv-muted flex gap-2 text-[14px]">
                    <WarningIcon className="mt-0.5 size-4 shrink-0" />
                    {t('social.outsideSlot')}
                  </p>
                )}
              </div>
              )}

              <div className="border-t border-base-300 pt-4">
                <button
                  type="button"
                  aria-expanded={more}
                  aria-controls="post-more"
                  onClick={() => setMore((open) => !open)}
                  className="flex w-full items-center gap-2 rounded-lg text-left"
                >
                  <ChevronRightIcon className={`size-5 shrink-0 transition-transform ${more ? 'rotate-90' : ''}`} />
                  <span className="shrink-0 font-medium">{t('social.moreOptions')}</span>
                  {!more && (
                    <Spaced className="sv-muted min-w-0 overflow-hidden whitespace-nowrap text-[14px] !flex-nowrap">{summary}</Spaced>
                  )}
                </button>
                {more && (
                  <div id="post-more" className="mt-5 space-y-6">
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
                      {tried && platforms.length === 0 && (
                        <p className="text-[14px] text-error">{t('social.needPlatform')}</p>
                      )}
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
                      <select
                        value={campaignId}
                        onChange={(event) => setCampaignId(event.target.value)}
                        className="select w-full"
                      >
                        <option value="">{t('social.noCampaign')}</option>
                        {campaigns.map((campaign) => (
                          <option key={campaign.id} value={campaign.id}>
                            {campaign.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}
              </div>
            </fieldset>

            <aside className="space-y-3 self-start border-t border-base-300 px-5 py-6 sm:px-8 lg:sticky lg:top-0 lg:border-t-0 lg:pt-2 lg:pr-8 lg:pl-0">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">{t('social.preview')}</span>
                <div className="flex gap-2">
                  {profiles.length > 1 && (
                    <div role="tablist" aria-label={t('social.previewProfile')} className="flex rounded-full bg-base-300/60 p-1">
                      {profiles.map((profile) => (
                        <button
                          key={profile}
                          type="button"
                          role="tab"
                          aria-selected={shownProfile === profile}
                          aria-label={t(`social.profileName.${profile}`)}
                          onClick={() => show(profile)}
                          className={`${segment} text-[12px] font-semibold`}
                        >
                          {t(`social.profile.${profile}`)}
                        </button>
                      ))}
                    </div>
                  )}
                  {platforms.length > 1 && (
                    <div role="tablist" aria-label={t('social.platforms')} className="flex rounded-full bg-base-300/60 p-1">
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
                            className={segment}
                          >
                            <Icon className="size-4" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
              {aiRunning ? (
                <PostPreviewSkeleton />
              ) : (
              <PostPreview
                key={`${shownProfile}-${shown}`}
                platform={shown}
                slides={previewSlides}
                caption={drafts[shownProfile].caption}
                when={when}
                active={Math.min(active, Math.max(0, previewSlides.length - 1))}
                onActive={setActive}
              />
              )}
            </aside>
          </div>
        </div>

        {!allPublished && (
          <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-base-300 px-5 py-4 sm:px-8">
            {(save.isError || (tried && !ready)) && (
              <p role="alert" className="mr-auto text-[14px] text-error">
                {t(save.isError ? (conflict ? 'social.noConsent' : 'support.error') : 'social.incomplete')}
              </p>
            )}
            {isNew && mode === 'ai' && !ai && (
              <button type="button" className="btn btn-primary" disabled={!ideaText.trim() || aiRunning} onClick={generate}>
                {aiRunning ? <span className="loading loading-spinner loading-sm" /> : <SparklesIcon className="size-4" />}
                {t(aiFailed || aiExpired || aiStatus.isError || startAi.isError ? 'social.ai.retry' : 'social.ai.generate')}
              </button>
            )}
            {!(isNew && mode === 'ai' && !ai) && (<>
              <button
                type="button"
                className={softButton}
                disabled={save.isPending || uploading !== null}
                onClick={() => submit('draft')}
              >
                {t('social.saveDraft')}
              </button>
              <button type="submit" className="btn btn-primary" disabled={save.isPending || uploading !== null}>
                {save.isPending && <span className="loading loading-spinner loading-sm" />}
                {t('social.approve')}
              </button>
            </>)}
          </footer>
        )}
      </form>
      {confirming && (
        <div className="absolute inset-0 z-10 grid place-items-center p-6" role="presentation">
          <div className="sv-overlay absolute inset-0" onClick={() => setConfirming(false)} />
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="post-unsaved-title"
            className="sv-zoom-in relative w-full max-w-md rounded-box border border-base-300 bg-base-100 p-6 shadow-[0_25px_50px_-12px_var(--sv-shadow)]"
          >
            <h3 id="post-unsaved-title" className="text-lg font-bold">
              {t('social.unsavedTitle')}
            </h3>
            <p className="sv-muted mt-2 text-[15px]">
              {t(ready ? 'social.unsavedBody' : 'social.unsavedIncomplete')}
            </p>
            {/* Én række: at kassere står for sig til venstre, Bliv og Gem kladde til højre. På mobil stablet. */}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
              <button type="button" className="btn btn-ghost text-error sm:mr-auto sm:-ml-3" onClick={onClose}>
                {t('social.discard')}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)}>
                {t('social.keepEditing')}
              </button>
              {ready && (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={save.isPending || uploading !== null}
                  onClick={() => {
                    setConfirming(false);
                    submit('draft');
                  }}
                >
                  {t('social.saveDraft')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
