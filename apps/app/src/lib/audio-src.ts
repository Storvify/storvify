// Api'en signerer lydens URL på ny ved hver hentning, så den samme fil får en
// ny URL, hver gang smagsprøven hentes (hvert 3. sekund, mens en stemme laves).
// Et nyt src starter lyden forfra, så afspilleren beholder sin URL, så længe
// filen er den samme (stien uden signaturen).
export function audioSrc(current: string | null, next: string | null): string | null {
  if (current && next && current.split('?')[0] === next.split('?')[0]) return current;
  return next;
}
