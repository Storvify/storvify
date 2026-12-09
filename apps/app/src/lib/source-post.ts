import { isPostId, SOURCE_POST_PARAM } from '@storvify/shared';
import { api } from './api';

// Opslaget, en ny bruger kom fra (SOURCE_POST_COOKIE i @storvify/shared).
// Landingen sætter ?post= på links hertil, men kun efter et ja til
// markedsføringscookies. Det huskes i fanen (sessionStorage), så det overlever
// login med Google og Apple, og sendes til api'en, så snart brugeren er logget
// ind. Api'en gemmer det kun på en konto, der lige er oprettet.
const KEY = 'sv_source_post';

/** Ved opstart: husk opslaget fra adressen. */
export function captureSourcePost() {
  const id = new URLSearchParams(location.search).get(SOURCE_POST_PARAM);
  if (!id || !isPostId(id)) return;
  try {
    sessionStorage.setItem(KEY, id);
  } catch {
    // Uden lager tælles købet bare ikke på opslaget.
  }
}

/** Når brugeren er logget ind: send opslaget én gang og glem det. */
export function sendSourcePost() {
  let id: string | null;
  try {
    id = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
  } catch {
    return;
  }
  if (id) void api.me.setSourcePost({ postId: id }).catch(() => undefined);
}
