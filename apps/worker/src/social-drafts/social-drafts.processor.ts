import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger, type OnModuleInit } from '@nestjs/common';
import { aiUsage, bookChapters, books, contentIdeas, marketingConsents, posts, socialCampaigns, type Db } from '@storvify/db';
import { socialDraftsDaV4 } from '@storvify/prompts';
import { draftProfiles, GENERATE_WEEKLY_DRAFTS, QUEUES, WEEKLY_DRAFTS, type PostMediaType } from '@storvify/shared';
import type { Queue } from 'bullmq';
import { and, arrayContains, asc, desc, eq, gte, inArray, isNull, lt, lte, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { ENV } from 'varlock/env';
import type { AiHooks } from '../ai/steps';
import { marketingClaude } from '../ai/claude';
import { parse } from '../ai/steps';
import { DB } from '../db/db.module';
import { notifyGoogleChat } from '../social/google-chat';
import { renderReel, renderSlide } from '../social/video/render';
import { bestPosts } from './best-posts';
import { addDays, copenhagenTime, DraftsSchema, englishOf, nextMonday, onePerSlot, slotTime, type Draft } from './drafts';

// Uddrag pr. bog, Claude må citere fra.
const EXCERPT_CHARS = 700;
// Så mange nye idéer fra idébanken kommer med, ældste først.
const IDEAS = 20;

/**
 * Laver næste uges udkast hver torsdag kl. 9: Claude skriver dem ud fra
 * brand-hjernen, ugens kampagner, idébanken, bøger med samtykke og vores egne tal, Remotion laver
 * grafikken, og de lægges i kalenderen som kladder, som vi godkender i admin.
 * Ugen springes over, hvis den allerede har udkast nok.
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
    await this.queue.upsertJobScheduler(GENERATE_WEEKLY_DRAFTS, {
      pattern: '0 9 * * 4',
      tz: 'Europe/Copenhagen',
    });
  }

  async process(): Promise<void> {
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
    const { output } = await parse(this.hooks(), 'social_drafts', DraftsSchema, {
      system: socialDraftsDaV4.system,
      maxTokens: 16000,
      // Marketings egen nøgle, adskilt fra bøgerne.
      client: marketingClaude,
      messages: [
        {
          role: 'user',
          content: socialDraftsDaV4.render({
            week: `${monday} til ${addDays(monday, 6)}`,
            count: String(WEEKLY_DRAFTS - planned.length),
            books: consented.map((b) => `- id ${b.id}: "${b.title}"\n  Uddrag: ${b.excerpt}`).join('\n'),
            ideas: ideas.map((i) => `- id ${i.id} (${i.kind}): ${i.body.replace(/\s+/g, ' ')}`).join('\n'),
            recent: await this.recentCaptions(),
            best: await bestPosts(this.db),
            campaigns: campaigns
              .map((c) => `- id ${c.id}: ${c.title} (${c.startsOn} til ${c.endsOn}) [${c.profiles.join(', ')}]: ${c.brief.replace(/\s+/g, ' ')}`)
              .join('\n'),
          }),
        },
      ],
    });

    const allowed = new Set(consented.map((b) => b.id));
    const known = new Set(ideas.map((i) => i.id));
    const running = new Map(campaigns.map((c) => [c.id, c]));
    const used = new Set<string>();
    let created = 0;
    for (const draft of onePerSlot(output.drafts, WEEKLY_DRAFTS - planned.length)) {
      try {
        const campaign = running.get(draft.campaignId);
        // Kampagnens profiler, ellers begge. Uden engelsk tekst kun dansk.
        const profiles = draftProfiles(campaign ? campaign.profiles : null).filter(
          (profile) => profile === 'da' || draft.caption_en.trim(),
        );
        // Begge udgaver får samme tidspunkt og hører sammen.
        const scheduledAt = copenhagenTime(addDays(monday, draft.day), slotTime(draft.slot));
        const groupId = profiles.length > 1 ? randomUUID() : null;
        for (const profile of profiles) {
          const version = profile === 'en' ? englishOf(draft) : draft;
          const media = await this.render(version);
          await this.db.insert(posts).values({
            status: 'draft',
            scheduledAt,
            platforms: ['instagram', 'facebook'],
            caption: version.caption.trim(),
            ...media,
            profile,
            groupId,
            // Kun en bog med samtykke; ellers ingen bog.
            bookId: allowed.has(draft.bookId) ? draft.bookId : null,
            ideaId: known.has(draft.ideaId) ? draft.ideaId : null,
            campaignId: campaign ? campaign.id : null,
            // Facebook-opslaget linker til profilens landing med UTM (profileLink).
            linkUrl: profile === 'en' ? ENV.WEB_URL_EN : ENV.WEB_URL_DA,
          });
        }
        if (known.has(draft.ideaId)) used.add(draft.ideaId);
        created++;
      } catch (error) {
        // Ét udkast, der ikke kan renderes, stopper ikke resten.
        this.logger.error(`Draft for day ${draft.day} ${draft.slot} failed: ${(error as Error).message}`);
      }
    }
    if (used.size > 0) {
      await this.db.update(contentIdeas).set({ status: 'used' }).where(inArray(contentIdeas.id, [...used]));
    }
    this.logger.log(`Created ${created} drafts for the week of ${monday}`);
    await notifyGoogleChat(
      created > 0
        ? `${created} udkast til ugen fra ${monday} er klar til godkendelse: ${ENV.ADMIN_URL}/social`
        : `Ugens udkast fra ${monday} kunne ikke laves. Se workerens log.`,
    );
  }

  private async render(
    draft: Draft,
  ): Promise<{ mediaUrl: string; mediaType: PostMediaType; carouselUrls: string[] | null }> {
    if (draft.format === 'reel') {
      const lines = draft.lines.filter((l) => l.trim()).slice(0, 4);
      const mediaUrl = await renderReel({ headline: draft.headline, lines });
      return { mediaUrl, mediaType: 'video', carouselUrls: null };
    }
    if (draft.format === 'carousel') {
      const slides = draft.slides.filter((s) => s.headline.trim()).slice(0, 6);
      if (slides.length >= 2) {
        const urls: string[] = [];
        for (const [i, slide] of slides.entries()) {
          urls.push(
            await renderSlide({ ...slide, counter: `${i + 1}/${slides.length}`, light: i % 2 === 1 }),
          );
        }
        return { mediaUrl: urls[0]!, mediaType: 'carousel', carouselUrls: urls };
      }
    }
    const mediaUrl = await renderSlide({ headline: draft.headline, body: draft.body, counter: '', light: false });
    return { mediaUrl, mediaType: 'image', carouselUrls: null };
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
      .where(
        and(
          isNull(marketingConsents.revokedAt),
          arrayContains(marketingConsents.scopes, ['book']),
          isNull(books.deletedAt),
        ),
      );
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

  // Udkastene hører ikke til en bog: prisen gemmes uden book_id, så den tæller
  // med i omkostningerne (#107), men ikke i loftet pr. bog.
  private hooks(): AiHooks {
    return {
      before: async () => undefined,
      after: async (step, call) => {
        await this.db.insert(aiUsage).values({ bookId: null, step, ...call });
        this.logger.log(`${step}: ${call.model}, $${call.cost}`);
      },
    };
  }
}
