// pnpm dev kan åbnes både på localhost og på maskinens IP (fx fra en telefon på
// samme wifi), og IP'en kan skifte, mens dev kører. Reglerne her gælder kun
// http-adresser på lokale hosts, så prod (https) er uberørt.

/** localhost eller en adresse i et privat IPv4-net (10/8, 172.16/12, 192.168/16). */
export function isLocalDevHost(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    /^(10\.\d+|172\.(1[6-9]|2\d|3[01])|192\.168)\.\d+\.\d+$/.test(hostname)
  );
}

/**
 * En lokal dev-URL flyttet over på den host, siden er åbnet på, så api-kald og
 * links følger med, uanset om siden er åbnet på localhost eller IP'en. Alt
 * andet, og alt uden for browseren, returneres uændret.
 */
export function onPageHost(url: string): string {
  const page = (globalThis as { location?: { hostname: string } }).location;
  // Skrevet uden URL, fordi shared også bygges uden DOM- og Node-typer.
  const match = /^http:\/\/([^/:]+)(.*)$/.exec(url);
  if (!page || !match || !isLocalDevHost(match[1]!) || !isLocalDevHost(page.hostname)) {
    return url;
  }
  return `http://${page.hostname}${match[2]}`;
}
