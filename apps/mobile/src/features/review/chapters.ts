import AsyncStorage from '@react-native-async-storage/async-storage';
import { OPEN_REQUEST_STATUSES, type BookChapter } from '@storvify/shared';

// Hvilke kapitler der er godkendt med "Godkend og næste", huskes på enheden,
// som på web (pages/book/review.tsx), så det kræver ingen kolonne.
const readKey = (bookId: string) => `storvify.read.${bookId}`;

export async function readChapters(bookId: string): Promise<number[]> {
  try {
    const parsed: unknown = JSON.parse((await AsyncStorage.getItem(readKey(bookId))) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

/** Vent på den, før listen vises igen, så kapitlet står som godkendt. */
export async function markRead(bookId: string, index: number) {
  const read = new Set(await readChapters(bookId));
  read.add(index);
  // Kan lageret ikke skrives, huskes det ikke.
  await AsyncStorage.setItem(readKey(bookId), JSON.stringify([...read])).catch(() => undefined);
}

/** Et ønske, der er i gang eller venter på Behold/Fortryd. */
export function isOpenRequest(chapter: BookChapter): boolean {
  return !!chapter.request && (OPEN_REQUEST_STATUSES as readonly string[]).includes(chapter.request.status);
}
