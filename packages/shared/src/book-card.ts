import type { Translate } from './app-text';
import { ownsBook, type Book } from './book';
import type { BookAudio } from './book-audio';

export function sinceDays(iso: string, locale: string): string {
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(
    Math.round((Date.parse(iso) - Date.now()) / 86_400_000),
    'day',
  );
}

// Teksten under titlen følger bogens livscyklus (canvasset "Bogkort - livscyklus").
// Den følger trinnet, ikke status: status er allerede 'ready' fra købet, mens
// resten af bogen skrives, gennemlæses og læses op.
export function bookCardSubtitle(book: Book, t: Translate, locale: string): string | string[] {
  const { stage, actor } = book.progress;
  const turn = actor === 'user' ? 'user' : 'storvify';
  switch (stage) {
    case 'setup':
    case 'interview':
    case 'memories':
      return book.lastAnswerAt
        ? t('books.lastConversation', { when: sinceDays(book.lastAnswerAt, locale) })
        : t('books.firstConversation');
    case 'facts':
      return t(`books.stage.facts.${turn}`);
    case 'outline':
      return t(`books.stage.outline.${turn}`);
    case 'sample':
      return t(`books.stage.sample.${turn}`);
    case 'writing': {
      const { done, total } = book.chapters;
      return total > 0
        ? t('books.stage.writing', { current: Math.min(done + 1, total), total })
        : t('progress.stage.writing');
    }
    case 'review':
      return t('books.stage.review');
    case 'voicing':
      return t(`books.stage.voicing.${turn}`);
  }
  // Uden lyd er bogen kun en bog, indtil oplæsningen er bygget.
  if (book.status === 'ready') {
    const { total } = book.chapters;
    return [
      t(book.audioSeconds > 0 ? 'books.bookAndAudio' : 'books.bookOnly'),
      t(total === 1 ? 'library.chapterCount.one' : 'library.chapterCount.other', { count: total }),
    ];
  }
  return t(`status.${book.status}`);
}

/** Hvem en delt bog kommer fra, eller null for ens egen. */
export function sharedByText(book: Book, t: Translate): string | null {
  if (ownsBook(book)) return null;
  return book.sharedBy ? t('books.sharedBy', { name: book.sharedBy }) : t('books.shared');
}

/** Hvem der læser bogen op. "Din stemme" er kun fortællerens egen: andre ser navnet. */
export function readByText(voice: BookAudio['voice'], book: Book, t: Translate): string {
  if (voice !== 'own') return t('player.stockVoice', { name: t(`sample.voices.${voice}`) });
  if (book.role === 'creator') return t('player.ownVoice');
  return book.sharedBy ? t('player.stockVoice', { name: book.sharedBy }) : t('player.narratorVoice');
}
