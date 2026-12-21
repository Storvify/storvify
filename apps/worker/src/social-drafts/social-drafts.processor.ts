import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger, type OnModuleInit } from '@nestjs/common';
import {
  activeBookTextConsent,
  bookChapters,
  books,
  contentIdeas,
  marketingConsents,
  posts,
  socialCampaigns,
  type Db,
} from '@storvify/db';
import { socialConceptsDaV3, socialDraftDaV8, socialDraftsDaV17 } from '@storvify/prompts';
import {
  brandFor,
  draftProfiles,
  GENERATE_SINGLE_DRAFT,
  GENERATE_WEEKLY_DRAFTS,
  pickPhoto,
  QUEUES,
  RequestAiDraftSchema,
  resolvePhoto,
  slideLayout,
  WEEKLY_DRAFTS,
  type AiDraft,
  type BrandAsset,
  type PhotoChoice,
  type PhotoFocus,
  type PostMediaType,
  type PostProfile,
  type RequestAiDraft,
  danishDay,
  TIME_ZONE,
} from '@storvify/shared';
import type { Job, Queue } from 'bullmq';
import { and, asc, desc, eq, gte, inArray, lt, lte, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { ENV } from 'varlock/env';
import { marketingAiHooks } from '../ai/budget';
import type { AiHooks } from '../ai/steps';
import { marketingClaude } from '../ai/claude';
import { parse } from '../ai/steps';
import { DB } from '../db/db.module';
import { brandLibrary } from '../social/brand/library';
import { notifyGoogleChat } from '../social/google-chat';
import { looksAuthentic } from '../social/photos/authenticity';
import { editWithFlux } from '../social/photos/flux';
import { libraryPhotos } from '../social/photos/library';
import { renderListen, renderReel, renderSlide } from '../social/video/render';
import { bestPosts } from './best-posts';
import { CONCEPTS_PER_POST, conceptLines, ConceptsSchema, pickConcepts } from './concepts';
import { bestDraft, conceptNovelty } from './draft-check';
import { taste } from './taste';
import { scheduleInProduction } from '../schedule';
import {
  addDays,
  bySlot,
  copenhagenTime,
  DraftsSchema,
  englishOf,
  nextMonday,
  SingleDraftSchema,
  slotTime,
  type Draft,
} from './drafts';

// Uddrag pr. bog, Claude må citere fra.
const EXCERPT_CHARS = 700;
// Så mange nye idéer fra idébanken kommer med, ældste først.
const IDEAS = 20;

/**
 * Laver næste uges udkast hver torsdag kl. 9: en kreativ direktør (Claude) finder
 * på flere koncepter, end der er tidspunkter, ud fra brand-hjernen, ugens
 * kampagner, idébanken, bøger med samtykke og vores egne tal (concepts.ts). Jev
 * vælger de mest overraskende, Claude skriver dem ud med alle regler, Jev og
 * koden sorterer dem fra, der bryder reglerne (draft-check.ts), Remotion laver
 * grafikken, og de lægges i kalenderen som kladder, som vi godkender i admin.
 * Ugen springes over, hvis den allerede har udkast nok. Laver også ét opslag
 * med det samme, når vi beder om det i editoren (GENERATE_SINGLE_DRAFT).
 */
@Processor(QUEUES.socialDrafts)
export class SocialDraftsProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(SocialDraftsProcessor.name);

  constructor(
    @Inject(DB) private readonly db: Db,
    @InjectQueue(QUEUES.socialDrafts) private readonly queue: Queue,
  ) {
    super();
  }

  async onModuleInit() {
    await scheduleInProduction(this.queue, GENERATE_WEEKLY_DRAFTS, {
      pattern: '0 9 * * 4',
      tz: TIME_ZONE,
    });
  }

  // Ugens udkast (torsdag og "Lav udkast nu") eller ét opslag fra editoren.
  async process(job: Job): Promise<AiDraft | void> {
    if (job.name === GENERATE_SINGLE_DRAFT) return this.single(RequestAiDraftSchema.parse(job.data));
    return this.weekly();
  }

  private async weekly(): Promise<void> {
    const monday = nextMonday(new Date());
    const from = copenhagenTime(monday, '00:00');
    const to = copenhagenTime(addDays(monday, 7), '00:00');
    // En gruppe (dansk og engelsk udgave) tæller som ét opslag.
    const planned = await this.db
      .selectDistinct({ id: sql<string>`coalesce(${posts.groupId}, ${posts.id})` })
      .from(posts)
      .where(and(gte(posts.scheduledAt, from), lt(posts.scheduledAt, to)));
    if (planned.length >= WEEKLY_DRAFTS) {
      this.logger.log(`Week of ${monday} already has ${planned.length} posts`);
      return;
    }

    const consented = await this.consentedBooks();
    const ideas = await this.newIdeas();
    const campaigns = await this.campaigns(monday, addDays(monday, 6));
    const photos = await libraryPhotos(this.db);
    const brand = await this.brand();
    const count = WEEKLY_DRAFTS - planned.length;
    const books = consented.map((b) => `- id ${b.id}: "${b.title}"\n  Uddrag: ${b.excerpt}`).join('\n');
    const recent = await this.recentCaptions();
    const best = await bestPosts(this.db);
    const liked = await taste(this.db);
    const campaignLines = campaigns
      .map((c) => `- id ${c.id}: ${c.title} (${c.startsOn} til ${c.endsOn}) [${c.profiles.join(', ')}]: ${c.brief.replace(/\s+/g, ' ')}`)
      .join('\n');

    // Første trin: koncepter uden formatregler, så de ikke bliver for trygge.
    const { output: ideation } = await parse(this.hooks(), 'social_concepts', ConceptsSchema, {
      system: socialConceptsDaV3.system,
      maxTokens: 16000,
      client: marketingClaude,
      messages: [
        {
          role: 'user',
          content: socialConceptsDaV3.render({
            week: `${monday} til ${addDays(monday, 6)}`,
            count: String(count * CONCEPTS_PER_POST),
            books,
            ideas: ideas.map((i) => `- id ${i.id} (${i.kind}): ${i.body.replace(/\s+/g, ' ')}`).join('\n'),
            recent,
            best,
            campaigns: campaignLines,
            taste: liked,
          }),
        },
      ],
    });
    const scored = await Promise.all(
      ideation.concepts.map(async (concept) => ({ concept, score: await conceptNovelty(this.hooks(), concept) })),
    );
    const concepts = pickConcepts(scored, count);

    const { output } = await parse(this.hooks(), 'social_drafts', DraftsSchema, {
      system: socialDraftsDaV17.system,
      // Tre bud pr. tidspunkt, på dansk og engelsk.
      maxTokens: 64000,
      // Marketings egen nøgle, adskilt fra bøgerne.
      client: marketingClaude,
      messages: [
        {
          role: 'user',
          content: socialDraftsDaV17.render({
            week: `${monday} til ${addDays(monday, 6)}`,
            count: String(concepts.length),
            concepts: conceptLines(concepts),
            books,
            recent,
            best,
            campaigns: campaignLines,
            photos: photos
              .map((p) => `- id ${p.id}${p.isPremium ? ' [premium]' : ''} (mennesker: ${p.hasPeople ? 'ja' : 'nej'}): ${p.description.replace(/\s+/g, ' ')}`)
              .join('\n'),
            brand: this.brandLines(brand),
            taste: liked,
          }),
        },
      ],
    });

    const allowed = new Set(consented.map((b) => b.id));
    const known = new Set(ideas.map((i) => i.id));
    const running = new Map(campaigns.map((c) => [c.id, c]));
    const used = new Set<string>();
    let created = 0;
    // Tidspunkter, hvor intet bud bestod tjekket, og hvorfor (til Google Chat).
    let rejected = 0;
    let editsRejected = 0;
    let editsFailed = 0;
    const reasons = new Set<string>();
    for (const candidates of bySlot(output.drafts, WEEKLY_DRAFTS - planned.length)) {
      const { day, slot } = candidates[0]!;
      try {
        const { draft, problems } = await bestDraft(this.hooks(), candidates, liked);
        if (!draft) {
          rejected++;
          problems.forEach((p) => reasons.add(p));
          this.logger.warn(`All drafts for day ${day} ${slot} rejected: ${problems.join(', ')}`);
          continue;
        }
        const campaign = running.get(draft.campaignId);
        // Kampagnens profiler, ellers begge. Uden engelsk tekst kun dansk.
        const profiles = draftProfiles(campaign ? campaign.profiles : null).filter(
          (profile) => profile === 'da' || draft.caption_en.trim(),
        );
        const { items, editFailed, editRejected } = await this.versions(draft, profiles, photos, brand, `day ${day} ${slot}`);
        if (editFailed) editsFailed++;
        else if (editRejected) editsRejected++;
        // Begge udgaver får samme tidspunkt og hører sammen.
        const scheduledAt = copenhagenTime(addDays(monday, draft.day), slotTime(draft.slot));
        const groupId = items.length > 1 ? randomUUID() : null;
        for (const item of items) {
          await this.db.insert(posts).values({
            status: 'draft',
            scheduledAt,
            platforms: ['instagram', 'facebook'],
            caption: item.version.caption.trim(),
            ...item.media,
            photoId: item.photoId,
            uneditedMediaUrl: item.uneditedMediaUrl,
            profile: item.profile,
            groupId,
            // Kun en bog med samtykke; ellers ingen bog.
            bookId: allowed.has(draft.bookId) ? draft.bookId : null,
            ideaId: known.has(draft.ideaId) ? draft.ideaId : null,
            campaignId: campaign ? campaign.id : null,
            // Facebook-opslaget linker til profilens landing med UTM (profileLink).
            linkUrl: item.profile === 'en' ? ENV.WEB_URL_EN : ENV.WEB_URL_DA,
          });
        }
        if (known.has(draft.ideaId)) used.add(draft.ideaId);
        created++;
      } catch (error) {
        // Ét udkast, der ikke kan tjekkes eller renderes, stopper ikke resten.
        this.logger.error(`Draft for day ${day} ${slot} failed: ${(error as Error).message}`);
      }
    }
    if (used.size > 0) {
      await this.db.update(contentIdeas).set({ status: 'used' }).where(inArray(contentIdeas.id, [...used]));
    }
    this.logger.log(`Created ${created} drafts for the week of ${monday}, rejected ${rejected}`);
    const sorted = rejected > 0 ? ` ${rejected} sorteret fra: ${[...reasons].join(', ')}.` : '';
    const editNotes = [
      ...(editsRejected > 0 ? [`${editsRejected} fotoredigering(er) afvist af ægthedstjekket`] : []),
      ...(editsFailed > 0 ? [`${editsFailed} fotoredigering(er) fejlede`] : []),
    ];
    const edits = editNotes.length > 0 ? ` ${editNotes.join(', ')}; originalen er brugt.` : '';
    await notifyGoogleChat(
      created > 0
        ? `${created} udkast til ugen fra ${monday} er klar til godkendelse: ${ENV.ADMIN_URL}/social${sorted}${edits}`
        : `Ugens udkast fra ${monday} kunne ikke laves.${sorted || ' Se workerens log.'}${edits}`,
    );
  }

  /**
   * Ét opslag om en idé fra editoren: samme kontekst, tre bud og tjek som
   * ugens udkast, men intet indsættes. Resultatet er jobbets returværdi, og
   * editoren henter det via api'en. Består intet bud, fejler jobbet med
   * grundene, som editoren viser.
   */
  private async single(input: RequestAiDraft): Promise<AiDraft> {
    const today = danishDay();
    const consented = await this.consentedBooks();
    const campaigns = await this.campaigns(today, today);
    const photos = await libraryPhotos(this.db);
    const brand = await this.brand();
    const { output } = await parse(this.hooks(), 'social_draft', SingleDraftSchema, {
      system: socialDraftDaV8.system,
      maxTokens: 16000,
      // Marketings egen nøgle, adskilt fra bøgerne.
      client: marketingClaude,
      messages: [
        {
          role: 'user',
          content: socialDraftDaV8.render({
            idea: input.idea,
            format: input.format === 'auto' ? 'vælg selv mellem image, reel og carousel' : input.format,
            today,
            books: consented.map((b) => `- id ${b.id}: "${b.title}"\n  Uddrag: ${b.excerpt}`).join('\n'),
            campaigns: campaigns
              .map((c) => `- id ${c.id}: ${c.title} (${c.startsOn} til ${c.endsOn}) [${c.profiles.join(', ')}]: ${c.brief.replace(/\s+/g, ' ')}`)
              .join('\n'),
            photos: photos
              .map((p) => `- id ${p.id}${p.isPremium ? ' [premium]' : ''} (mennesker: ${p.hasPeople ? 'ja' : 'nej'}): ${p.description.replace(/\s+/g, ' ')}`)
              .join('\n'),
            brand: this.brandLines(brand),
            recent: await this.recentCaptions(),
            best: await bestPosts(this.db),
          }),
        },
      ],
    });
    const candidates: Draft[] = output.drafts
      .map((d) => ({ ...d, day: 0, slot: 'morning' as const }))
      .filter((d) => d.format !== 'audio' && (input.format === 'auto' || d.format === input.format));
    if (candidates.length === 0) throw new Error('Claude gav intet bud i det valgte format');
    const { draft, problems } = await bestDraft(this.hooks(), candidates, await taste(this.db));
    if (!draft) throw new Error(`Intet bud bestod tjekket: ${problems.join(', ')}`);
    const campaign = campaigns.find((c) => c.id === draft.campaignId);
    const profiles = draftProfiles(campaign ? campaign.profiles : null).filter(
      (profile) => profile === 'da' || draft.caption_en.trim(),
    );
    if (profiles.length === 0) throw new Error('Buddet har ingen udgave, der kan bruges');
    const { items, editFailed, editRejected } = await this.versions(draft, profiles, photos, brand, 'single draft');
    return {
      variants: items.map((item) => ({
        profile: item.profile,
        caption: item.version.caption.trim(),
        mediaUrl: item.media.mediaUrl,
        mediaType: item.media.mediaType,
        carouselUrls: item.media.carouselUrls,
        uneditedMediaUrl: item.uneditedMediaUrl,
      })),
      photoId: items[0]?.photoId ?? null,
      // Kun en bog med samtykke; ellers ingen bog.
      bookId: consented.some((b) => b.id === draft.bookId) ? draft.bookId : null,
      campaignId: campaign?.id ?? null,
      ideaId: input.ideaId,
      editsRejected: editRejected ? 1 : 0,
      editsFailed: editFailed ? 1 : 0,
    };
  }

  /**
   * Udgaverne af et valgt bud pr. profil: samme foto til begge (redigeret,
   * hvis Claude bad om det, fotoet er uden mennesker, og ægthedstjekket
   * godkender), grafikken og, er fotoet redigeret, grafikken med originalen,
   * så admin kan skifte. Kun første slide af den: det er den, der skiftes.
   */
  private async versions(
    draft: Draft,
    profiles: PostProfile[],
    photos: Awaited<ReturnType<typeof libraryPhotos>>,
    brand: BrandAsset[],
    label: string,
  ) {
    const choice = draft.format === 'audio' ? null : pickPhoto(photos, draft);
    const resolved = choice
      ? await resolvePhoto(choice, {
          edit: editWithFlux,
          check: (original, edited, instruction) => looksAuthentic(this.hooks(), original, edited, instruction),
        })
      : null;
    if (resolved?.error) {
      this.logger.warn(`Photo edit for ${label} failed: ${(resolved.error as Error).message}; using the original`);
    } else if (resolved?.rejected) {
      this.logger.warn(`Photo edit for ${label} rejected; using the original`);
    }
    const items = [];
    for (const profile of profiles) {
      const version = profile === 'en' ? englishOf(draft) : draft;
      const { media, photo } = await this.renderSafely(version, profile, choice, resolved, brand, label);
      const unedited =
        photo === 'edited'
          ? await this.render(version, profile, choice, choice!.photo.url, brand, true).catch((error: Error) => {
              this.logger.warn(`Render with the unedited photo for ${label} failed: ${error.message}`);
              return null;
            })
          : null;
      items.push({
        profile,
        version,
        media,
        photoId: photo === 'none' ? null : (choice?.photo.id ?? null),
        uneditedMediaUrl: unedited?.mediaUrl ?? null,
      });
    }
    return { items, editFailed: !!resolved?.error, editRejected: !resolved?.error && !!resolved?.rejected };
  }

  // Før migrationen er kørt findes tabellen ikke; så bruges ingen logoer.
  private async brand(): Promise<BrandAsset[]> {
    try {
      return await brandLibrary(this.db);
    } catch (error) {
      this.logger.warn(`Brand library unavailable: ${(error as Error).message}; rendering without logos and elements`);
      return [];
    }
  }

  /**
   * Grafikken til et opslag. Et opslag går aldrig tabt på grund af et foto,
   * logo eller element: fejler renderen med det redigerede foto, prøves
   * originalen og så uden foto, alle med logo og elementer. Fejler de også,
   * renderes uden foto og uden brand. Kun en fejl uden begge dele kastes videre.
   */
  private async renderSafely(
    draft: Draft,
    profile: PostProfile,
    choice: PhotoChoice | null,
    resolved: { src: string; edited: boolean } | null,
    brand: BrandAsset[],
    label: string,
  ) {
    const attempts = [
      ...(resolved?.edited ? [{ photo: 'edited' as const, src: resolved.src }] : []),
      ...(choice ? [{ photo: 'original' as const, src: choice.photo.url }] : []),
      { photo: 'none' as const, src: null },
    ];
    for (const attempt of attempts) {
      try {
        const photoChoice = attempt.src ? choice : null;
        return { media: await this.render(draft, profile, photoChoice, attempt.src, brand), photo: attempt.photo };
      } catch (error) {
        this.logger.warn(`Render with the ${attempt.photo} photo for ${label} failed: ${(error as Error).message}`);
      }
    }
    this.logger.warn(`Rendering ${label} without logo and elements`);
    return { media: await this.render(draft, profile, null, null, []), photo: 'none' as const };
  }

  // firstSlideOnly: kun carouselens første slide (den med fotoet), til
  // grafikken med originalfotoet.
  private async render(
    draft: Draft,
    profile: PostProfile,
    choice: PhotoChoice | null,
    src: string | null,
    brand: BrandAsset[],
    firstSlideOnly = false,
  ): Promise<{ mediaUrl: string; mediaType: PostMediaType; carouselUrls: string[] | null }> {
    const photo = src ?? '';
    const photoFocus: PhotoFocus = choice?.focus ?? 'center';
    const photoId = choice?.photo.id;
    // overlay og type er på bordeaux; de andre på creme.
    const layout = slideLayout(draft.layout, !!src);
    const background = layout === 'overlay' || layout === 'type' ? 'dark' : 'light';
    const on = (background: 'light' | 'dark', withBackdrop: boolean) => brandFor(brand, draft, background, withBackdrop);
    // Uddraget er opdigtet (docs/MARKETING.md, "Fiktivt indhold"), og reelen siger det.
    if (draft.format === 'audio' && draft.excerpt.trim()) {
      const mediaUrl = await renderListen({
        headline: draft.headline,
        label: profile === 'en' ? 'An example from a Storvify book' : 'Eksempel fra en Storvify-bog',
        text: draft.excerpt.trim(),
        voice: draft.voice === 'mads' ? 'mads' : 'ida',
        brand: on('dark', false),
      });
      return { mediaUrl, mediaType: 'video', carouselUrls: null };
    }
    if (draft.format === 'reel') {
      const lines = draft.lines.filter((l) => l.trim()).slice(0, 4);
      // En reel har kun overlay og split. Reelens tekst står midt i billedet,
      // så et foto med mennesker får altid split (teksten under fotoet).
      const reelLayout = !photo || (layout === 'overlay' && !choice?.photo.hasPeople) ? 'overlay' : 'split';
      const mediaUrl = await renderReel(
        { layout: reelLayout, headline: draft.headline, lines, photo, photoFocus, ...on(reelLayout === 'split' ? 'light' : 'dark', !photo) },
        photoId,
      );
      return { mediaUrl, mediaType: 'video', carouselUrls: null };
    }
    if (draft.format === 'carousel') {
      const slides = draft.slides.filter((s) => s.headline.trim()).slice(0, 6);
      if (slides.length >= 2) {
        const urls: string[] = [];
        for (const [i, slide] of (firstSlideOnly ? slides.slice(0, 1) : slides).entries()) {
          // Fotoet kun på første slide; resten skifter mellem bordeaux og creme.
          const light = i % 2 === 1;
          const slidePhoto = i === 0 ? photo : '';
          urls.push(
            await renderSlide(
              {
                ...slide,
                // Opsætningen gælder kun første slide; resten er som før.
                layout: i === 0 ? layout : 'overlay',
                counter: `${i + 1}/${slides.length}`,
                light,
                photo: slidePhoto,
                photoFocus,
                ...on(i === 0 ? background : light && !slidePhoto ? 'light' : 'dark', !slidePhoto && (i > 0 || layout === 'overlay')),
              },
              i === 0 ? photoId : undefined,
            ),
          );
        }
        return { mediaUrl: urls[0]!, mediaType: 'carousel', carouselUrls: urls };
      }
    }
    const mediaUrl = await renderSlide(
      { layout, headline: draft.headline, body: draft.body, counter: '', light: false, photo, photoFocus, ...on(background, !photo && layout === 'overlay') },
      photoId,
    );
    return { mediaUrl, mediaType: 'image', carouselUrls: null };
  }

  // Logoer og elementer som linjer i prompten.
  private brandLines(brand: BrandAsset[]): string {
    return brand
      .map((a) => `- id ${a.id} (${a.kind === 'logo' ? 'logo' : `element, ${a.placement}`}, baggrund: ${a.background}): ${a.description.replace(/\s+/g, ' ')}`)
      .join('\n');
  }

  // Kampagner, hvis periode rammer mindst én dag i ugen.
  private async campaigns(from: string, to: string) {
    return this.db
      .select({
        id: socialCampaigns.id,
        title: socialCampaigns.title,
        brief: socialCampaigns.brief,
        startsOn: socialCampaigns.startsOn,
        endsOn: socialCampaigns.endsOn,
        profiles: socialCampaigns.profiles,
      })
      .from(socialCampaigns)
      .where(and(lte(socialCampaigns.startsOn, to), gte(socialCampaigns.endsOn, from)))
      .orderBy(asc(socialCampaigns.startsOn));
  }

  private async newIdeas() {
    return this.db
      .select({ id: contentIdeas.id, kind: contentIdeas.kind, body: contentIdeas.body })
      .from(contentIdeas)
      .where(eq(contentIdeas.status, 'new'))
      .orderBy(asc(contentIdeas.createdAt))
      .limit(IDEAS);
  }

  // Bøger med et aktivt samtykke til bogens tekst og et uddrag fra første kapitel.
  private async consentedBooks() {
    const rows = await this.db
      .selectDistinct({ id: books.id, title: books.title })
      .from(marketingConsents)
      .innerJoin(books, eq(books.id, marketingConsents.bookId))
      .where(activeBookTextConsent);
    return Promise.all(
      rows.map(async (book) => {
        const [chapter] = await this.db
          .select({ content: bookChapters.content })
          .from(bookChapters)
          .where(eq(bookChapters.bookId, book.id))
          .orderBy(asc(bookChapters.index))
          .limit(1);
        const text = (chapter?.content ?? []).map((p) => p.text).join(' ');
        return { ...book, excerpt: text.slice(0, EXCERPT_CHARS) || '(intet kapitel endnu)' };
      }),
    );
  }

  private async recentCaptions(): Promise<string> {
    const rows = await this.db
      .select({ caption: posts.caption })
      .from(posts)
      .orderBy(desc(posts.scheduledAt))
      .limit(15);
    return rows.map((r) => `- ${r.caption.replace(/\s+/g, ' ').slice(0, 200)}`).join('\n');
  }

  // Udkastene hører ikke til en bog (marketingAiHooks).
  private hooks(): AiHooks {
    return marketingAiHooks(this.db);
  }
}
