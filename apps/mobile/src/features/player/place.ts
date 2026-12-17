import AsyncStorage from '@react-native-async-storage/async-storage';

// Hvor man slap i lydbogen, husket på enheden pr. bog. Kan lageret ikke læses,
// begynder bogen forfra.
export type ListeningPlace = { chapterIndex: number; seconds: number };

const key = (bookId: string) => `storvify.player.${bookId}`;

export async function listeningPlace(bookId: string): Promise<ListeningPlace | null> {
  try {
    const saved: unknown = JSON.parse((await AsyncStorage.getItem(key(bookId))) ?? 'null');
    if (typeof saved !== 'object' || saved === null) return null;
    const { chapterIndex, seconds } = saved as Partial<ListeningPlace>;
    return typeof chapterIndex === 'number' && typeof seconds === 'number' ? { chapterIndex, seconds } : null;
  } catch {
    return null;
  }
}

export function saveListeningPlace(bookId: string, place: ListeningPlace) {
  void AsyncStorage.setItem(key(bookId), JSON.stringify(place)).catch(() => undefined);
}
