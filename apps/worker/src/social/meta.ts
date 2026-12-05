import { META_GRAPH_URL as GRAPH, type PostMediaType, type PostProfile } from '@storvify/shared';
import { ENV } from 'varlock/env';

// Instagram skal hente og behandle filen, før den kan udgives. En reel kan tage
// et par minutter.
const CONTAINER_POLL_MS = 5_000;
const CONTAINER_MAX_POLLS = 60;

export interface MetaMedia {
  caption: string;
  mediaUrl: string;
  mediaType: PostMediaType;
  // Slides i en carousel, i rækkefølge.
  carouselUrls: string[] | null;
}

async function graph<T>(path: string, params: Record<string, string>, method: 'GET' | 'POST', token: string): Promise<T> {
  const body = new URLSearchParams({ ...params, access_token: token });
  const res =
    method === 'GET'
      ? await fetch(`${GRAPH}/${path}?${body}`)
      : await fetch(`${GRAPH}/${path}`, { method, body });
  const json = (await res.json()) as T & { error?: { message: string; code: number } };
  if (!res.ok || json.error) {
    throw new Error(`Meta ${path.split('/').pop()}: ${json.error?.message ?? res.status} (${json.error?.code ?? 'http'})`);
  }
  return json;
}

// Instagram skal hente og behandle filen, før containeren kan bruges.
async function waitForContainer(id: string, token: string): Promise<void> {
  for (let poll = 0; ; poll++) {
    const { status_code } = await graph<{ status_code: string }>(id, { fields: 'status_code' }, 'GET', token);
    if (status_code === 'FINISHED') return;
    if (status_code === 'ERROR' || status_code === 'EXPIRED') {
      throw new Error(`Instagram container ${status_code}`);
    }
    if (poll >= CONTAINER_MAX_POLLS) throw new Error('Instagram container not FINISHED in time');
    await new Promise((resolve) => setTimeout(resolve, CONTAINER_POLL_MS));
  }
}

/**
 * Instagram: opret container, vent på FINISHED, udgiv. En carousel får først
 * en container pr. slide og så én samlet. Returnerer mediets id.
 */
/** Siden og Instagram-kontoen for en profil. */
export function metaAccount(profile: PostProfile): { pageId: string; igUserId: string } {
  // META_PAGE_ID og META_IG_USER_ID er de engelske (internationale) konti.
  return profile === 'da'
    ? { pageId: ENV.META_PAGE_ID_DA, igUserId: ENV.META_IG_USER_ID_DA }
    : { pageId: ENV.META_PAGE_ID, igUserId: ENV.META_IG_USER_ID };
}

export async function publishInstagram(media: MetaMedia, profile: PostProfile): Promise<string> {
  const token = ENV.META_SYSTEM_USER_TOKEN;
  const igUser = metaAccount(profile).igUserId;
  let params: Record<string, string>;
  if (media.mediaType === 'carousel') {
    const children: string[] = [];
    for (const url of media.carouselUrls ?? []) {
      const child = await graph<{ id: string }>(`${igUser}/media`, { image_url: url, is_carousel_item: 'true' }, 'POST', token);
      await waitForContainer(child.id, token);
      children.push(child.id);
    }
    params = { media_type: 'CAROUSEL', children: children.join(','), caption: media.caption };
  } else if (media.mediaType === 'video') {
    params = { media_type: 'REELS', video_url: media.mediaUrl, caption: media.caption };
  } else {
    params = { image_url: media.mediaUrl, caption: media.caption };
  }
  const container = await graph<{ id: string }>(`${igUser}/media`, params, 'POST', token);
  await waitForContainer(container.id, token);
  const published = await graph<{ id: string }>(`${igUser}/media_publish`, { creation_id: container.id }, 'POST', token);
  return published.id;
}

// Siden kræver et side-token. Det hentes med System User-tokenet hver gang,
// så intet token skal gemmes eller fornyes.
async function pageAccessToken(pageId: string): Promise<string> {
  const { access_token } = await graph<{ access_token: string }>(
    pageId,
    { fields: 'access_token' },
    'GET',
    ENV.META_SYSTEM_USER_TOKEN,
  );
  return access_token;
}

/**
 * Facebook-siden: billede via /photos, video via /videos, en carousel som
 * ikke-udgivne billeder samlet i ét opslag på /feed. Returnerer opslagets id.
 */
export async function publishFacebook(media: MetaMedia, profile: PostProfile): Promise<string> {
  const { pageId } = metaAccount(profile);
  const pageToken = await pageAccessToken(pageId);
  if (media.mediaType === 'carousel') {
    const photos: string[] = [];
    for (const url of media.carouselUrls ?? []) {
      const photo = await graph<{ id: string }>(`${pageId}/photos`, { url, published: 'false' }, 'POST', pageToken);
      photos.push(photo.id);
    }
    const attached = Object.fromEntries(
      photos.map((id, i) => [`attached_media[${i}]`, JSON.stringify({ media_fbid: id })]),
    );
    const post = await graph<{ id: string }>(`${pageId}/feed`, { message: media.caption, ...attached }, 'POST', pageToken);
    return post.id;
  }
  if (media.mediaType === 'video') {
    const video = await graph<{ id: string }>(
      `${pageId}/videos`,
      { file_url: media.mediaUrl, description: media.caption },
      'POST',
      pageToken,
    );
    return video.id;
  }
  const photo = await graph<{ id: string; post_id?: string }>(
    `${pageId}/photos`,
    { url: media.mediaUrl, message: media.caption },
    'POST',
    pageToken,
  );
  return photo.post_id ?? photo.id;
}

/** Tal for et opslag. null, når platformen ikke giver tallet. */
export interface MetaInsights {
  permalink: string | null;
  reach: number | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
}

type InsightRows = { data: { name: string; values?: { value: number }[]; total_value?: { value: number } }[] };
const metric = (rows: InsightRows, name: string): number | null => {
  const row = rows.data.find((r) => r.name === name);
  return row?.total_value?.value ?? row?.values?.[0]?.value ?? null;
};

/** Instagram: rækkevidde, visninger og interaktioner fra mediets insights. */
export async function instagramInsights(mediaId: string): Promise<MetaInsights> {
  const token = ENV.META_SYSTEM_USER_TOKEN;
  const { permalink } = await graph<{ permalink?: string }>(mediaId, { fields: 'permalink' }, 'GET', token);
  const rows = await graph<InsightRows>(
    `${mediaId}/insights`,
    { metric: 'reach,views,likes,comments,shares,saved' },
    'GET',
    token,
  );
  return {
    permalink: permalink ?? null,
    reach: metric(rows, 'reach'),
    views: metric(rows, 'views'),
    likes: metric(rows, 'likes'),
    comments: metric(rows, 'comments'),
    shares: metric(rows, 'shares'),
    saves: metric(rows, 'saved'),
  };
}

/**
 * Facebook: reaktioner, kommentarer og delinger fra opslaget selv, unikke
 * visninger fra insights. post_impressions_unique er udfaset; her bruges
 * post_total_media_view_unique.
 */
export async function facebookInsights(postId: string, profile: PostProfile): Promise<MetaInsights> {
  const token = await pageAccessToken(metaAccount(profile).pageId);
  const post = await graph<{
    permalink_url?: string;
    reactions?: { summary: { total_count: number } };
    comments?: { summary: { total_count: number } };
    shares?: { count: number };
  }>(
    postId,
    { fields: 'permalink_url,reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0),shares' },
    'GET',
    token,
  );
  const rows = await graph<InsightRows>(`${postId}/insights`, { metric: 'post_total_media_view_unique' }, 'GET', token);
  return {
    permalink: post.permalink_url ?? null,
    reach: metric(rows, 'post_total_media_view_unique'),
    views: null,
    likes: post.reactions?.summary.total_count ?? null,
    comments: post.comments?.summary.total_count ?? null,
    shares: post.shares?.count ?? 0,
    saves: null,
  };
}
