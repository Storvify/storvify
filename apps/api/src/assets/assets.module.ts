import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Controller, Get, Header, Module, StreamableFile } from '@nestjs/common';

// Logoet i mails. Det ligger her, fordi storvify.com og my.storvify.com står bag
// Cloudflare Access, så en mailklient får et login i stedet for billedet.
// api.storvify.com er offentlig.
//
// Svaret caches i et år, så skifter logoet, SKAL tallet i filnavnet tælle op.
// En ny sti er den eneste vej uden om en cache, vi ikke selv kan rydde.
export const LOGO_FILE = 'logo-1.png';

// Læses ved opstart: cwd er apps/api både lokalt og i containeren. Mangler
// filen, fejler api'en højlydt i stedet for at sende brudte billeder.
const logo = readFileSync(join(process.cwd(), 'assets', 'logo.png'));

@Controller('assets')
class AssetsController {
  @Get(LOGO_FILE)
  @Header('Content-Type', 'image/png')
  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  logo(): StreamableFile {
    // StreamableFile, ellers serialiserer Nest bufferen som JSON.
    return new StreamableFile(logo);
  }
}

@Module({ controllers: [AssetsController] })
export class AssetsModule {}
