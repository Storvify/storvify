import type { PostMediaType } from '@storvify/shared';
import { ENV } from 'varlock/env';

// Fast version, så Meta ikke ændrer svarene under os. Opdateres bevidst.
const GRAPH = 'https://graph.facebook.com/v26.0';
// Instagram skal hente og behandle filen, før den kan udgives. En reel kan tage
// et par minutter.
const CONTAINER_POLL_MS = 5_000;
const CONTAINER_MAX_POLLS = 60;

export interface MetaMedia {
  caption: string;
  mediaUrl: string;
  mediaType: PostMediaType;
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

/** Instagram: opret container, vent på FINISHED, udgiv. Returnerer mediets id. */
export async function publishInstagram(media: MetaMedia): Promise<string> {
  const token = ENV.META_SYSTEM_USER_TOKEN;
  const igUser = ENV.META_IG_USER_ID;
  const params: Record<string, string> =
    media.mediaType === 'video'
      ? { media_type: 'REELS', video_url: media.mediaUrl, caption: media.caption }
      : { image_url: media.mediaUrl, caption: media.caption };
  const container = await graph<{ id: string }>(`${igUser}/media`, params, 'POST', token);

  for (let poll = 0; ; poll++) {
    const { status_code } = await graph<{ status_code: string }>(
      container.id,
      { fields: 'status_code' },
      'GET',
      token,
    );
    if (status_code === 'FINISHED') break;
    if (status_code === 'ERROR' || status_code === 'EXPIRED') {
      throw new Error(`Instagram container ${status_code}`);
    }
    if (poll >= CONTAINER_MAX_POLLS) throw new Error('Instagram container not FINISHED in time');
    await new Promise((resolve) => setTimeout(resolve, CONTAINER_POLL_MS));
  }

  const published = await graph<{ id: string }>(`${igUser}/media_publish`, { creation_id: container.id }, 'POST', token);
  return published.id;
}

/** Facebook-siden: billede via /photos, video via /videos. Returnerer opslagets id. */
export async function publishFacebook(media: MetaMedia): Promise<string> {
  const pageId = ENV.META_PAGE_ID;
  // Siden kræver et side-token. Det hentes med System User-tokenet hver gang,
  // så intet token skal gemmes eller fornyes.
  const { access_token: pageToken } = await graph<{ access_token: string }>(
    pageId,
    { fields: 'access_token' },
    'GET',
    ENV.META_SYSTEM_USER_TOKEN,
  );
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
