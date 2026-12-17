import AsyncStorage from '@react-native-async-storage/async-storage';

// Hvor man slap i læseren, husket på enheden (webbens lib/reader-place.ts). Der
// gemmes det første afsnit på siden, ikke sidetallet, så stedet holder, selv om
// siderne skulle blive delt anderledes.
const key = (bookId: string) => `storvify.reader.${bookId}`;

export async function readerPlace(bookId: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(key(bookId));
  } catch {
    return null;
  }
}

export function saveReaderPlace(bookId: string, paragraphId: string) {
  void AsyncStorage.setItem(key(bookId), paragraphId).catch(() => undefined);
}
