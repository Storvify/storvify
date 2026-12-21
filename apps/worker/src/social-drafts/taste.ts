import { posts, type Db } from '@storvify/db';
import { POST_FEEDBACK_LIMIT, type PostFeedbackReason } from '@storvify/shared';
import { and, desc, eq, isNotNull, isNull, or } from 'drizzle-orm';

// Grundene, som AI'en får dem. Knapperne i admin har deres egne tekster (i18n).
const REASONS: Record<PostFeedbackReason, string> = {
  unclear: 'for kryptisk, man forstod det ikke med det samme',
  salesy: 'for sælgende',
  generic: 'for kedeligt og forudsigeligt',
  text_on_people: 'teksten stod oven på mennesker',
  ugly_design: 'grimt design',
};

/**
 * Vores smag som tekst til prompten og Jev: de opslag, vi har givet "Mere af
 * det her" eller afvist med en grund i admin, nyeste først. Én udgave pr.
 * opslag (den danske). Tom streng, når vi ikke har sagt noget endnu.
 */
export async function taste(db: Db): Promise<string> {
  const rows = await db
    .select({ liked: posts.liked, reasons: posts.feedbackReasons, note: posts.feedbackNote, caption: posts.caption, mediaType: posts.mediaType })
    .from(posts)
    .where(and(isNotNull(posts.feedbackAt), or(isNull(posts.groupId), eq(posts.profile, 'da'))))
    .orderBy(desc(posts.feedbackAt))
    .limit(POST_FEEDBACK_LIMIT);
  return rows
    .map((r) => {
      const why = [...r.reasons.map((reason) => REASONS[reason]), r.note && `"${r.note}"`].filter(Boolean).join('; ');
      return `- ${r.liked ? 'Mere af det her' : 'Afvist'}${why ? ` (${why})` : ''}: [${r.mediaType}] ${r.caption.replace(/\s+/g, ' ').slice(0, 200)}`;
    })
    .join('\n');
}
