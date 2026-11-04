// pnpm dev kan åbnes både på localhost og på maskinens IP (fx fra en telefon på
// samme wifi), og IP'en kan skifte, mens dev kører. Reglerne her gælder kun
// http-adresser på lokale hosts, så prod (https) er uberørt.

/**
 * Appens ekstra https-server i dev, til en telefon på maskinens IP: browsere
 * giver kun adgang til mikrofonen på https eller localhost (apps/app/vite.config.ts).
 */
export const DEV_HTTPS_PORT = 5443;

/** localhost eller en adresse i et privat IPv4-net (10/8, 172.16/12, 192.168/16). */
export function isLocalDevHost(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    /^(10\.\d+|172\.(1[6-9]|2\d|3[01])|192\.168)\.\d+\.\d+$/.test(hostname)
  );
}

/**
 * En lokal dev-URL flyttet over på `hostname`, så links og api-kald følger med,
 * uanset om siden er åbnet på localhost eller IP'en. Er URL'en eller hosten
 * ikke lokal, returneres URL'en uændret.
 */
export function onHost(url: string, hostname: string): string {
  // Skrevet uden URL, fordi shared også bygges uden DOM- og Node-typer.
  const match = /^(https?:\/\/)([^/:]+)(.*)$/.exec(url);
  if (!match || !isLocalDevHost(match[2]!) || !isLocalDevHost(hostname)) return url;
  return `${match[1]}${hostname}${match[3]}`;
}

/** `onHost` med den host, siden er åbnet på. Uden for browseren uændret. */
export function onPageHost(url: string): string {
  const page = (globalThis as { location?: { hostname: string } }).location;
  return page ? onHost(url, page.hostname) : url;
}
