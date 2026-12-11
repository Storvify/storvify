import { Injectable, Logger } from '@nestjs/common';
import { sameVariables, type Locale, type TranslationUsage } from '@storvify/shared';
import { DeepLClient, type TargetLanguageCode } from 'deepl-node';
import { ENV } from 'varlock/env';

// DeepL vil have en variant for engelsk. Britisk passer bedst til kunder i Europa.
const TARGET: Record<Locale, TargetLanguageCode> = { da: 'da', en: 'en-GB' };

/**
 * Oversættelse med DeepL, kun til vores egne tekster (spørgsmålsbanken og
 * opslag uden bog). På
 * Developer-planen må DeepL gemme det, der sendes, så brugernes indhold må
 * aldrig herigennem.
 */
@Injectable()
export class TranslationService {
  private readonly logger = new Logger(TranslationService.name);
  private readonly deepl = new DeepLClient(ENV.DEEPL_API_KEY);

  /**
   * Oversætter flere tekster i få kald (DeepL tager op til 50 ad gangen).
   * Variablerne pakkes i <v>, som DeepL lader stå. En tekst, der fejler eller
   * ikke har præcis de samme variabler som kilden, bliver null.
   */
  async translate(texts: string[], from: Locale, to: Locale): Promise<(string | null)[]> {
    const results: (string | null)[] = [];
    for (let i = 0; i < texts.length; i += 50) {
      const chunk = texts.slice(i, i + 50);
      try {
        const translated = await this.deepl.translateText(
          chunk.map((text) => text.replace(/(\{[^{}]+\})/g, '<v>$1</v>')),
          from,
          TARGET[to],
          // Den uformelle form ("du", ikke "Sie"), hvor sproget har en.
          { tagHandling: 'xml', ignoreTags: ['v'], formality: 'prefer_less' },
        );
        translated.forEach((result, j) => {
          const text = result.text.replace(/<\/?v>/g, '').trim();
          const ok = sameVariables(chunk[j]!, text);
          if (!ok) this.logger.warn(`Variablerne passede ikke i oversættelsen til ${to}`);
          results.push(ok ? text : null);
        });
      } catch (error) {
        this.logger.error(`DeepL fejlede (${to}): ${(error as Error).message}`);
        results.push(...chunk.map(() => null));
      }
    }
    return results;
  }

  async usage(): Promise<TranslationUsage> {
    const usage = await this.deepl.getUsage();
    return {
      characterCount: usage.character?.count ?? 0,
      characterLimit: usage.character?.limit ?? 0,
    };
  }
}
