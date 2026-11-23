import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Controller, Get, Header, Module, StreamableFile } from '@nestjs/common';
import { MAIL_LOGOS } from '@storvify/shared';

// Logoerne i mails. De ligger her, fordi storvify.com og my.storvify.com står
// bag Cloudflare Access, så en mailklient får et login i stedet for billedet.
// api.storvify.com er offentlig.
//
// Svaret caches i et år, så skifter et logo, SKAL tallet i filnavnet tælle op
// (MAIL_LOGOS i @storvify/shared). En ny sti er den eneste vej uden om en
// cache, vi ikke selv kan rydde.

// Læses ved opstart: cwd er apps/api både lokalt og i containeren. Mangler
// en fil, fejler api'en højlydt i stedet for at sende brudte billeder.
const read = (file: string) => readFileSync(join(process.cwd(), 'assets', file));
const color = read('logo.png');
const cream = read('logo-cream.png');

@Controller('assets')
class AssetsController {
  // I farver, på mailens lyse top.
  @Get(MAIL_LOGOS.color)
  @Header('Content-Type', 'image/png')
  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  logo(): StreamableFile {
    // StreamableFile, ellers serialiserer Nest bufferen som JSON.
    return new StreamableFile(color);
  }

  // Creme, på det mørke gavekort i mailen.
  @Get(MAIL_LOGOS.cream)
  @Header('Content-Type', 'image/png')
  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  logoCream(): StreamableFile {
    return new StreamableFile(cream);
  }
}

@Module({ controllers: [AssetsController] })
export class AssetsModule {}
