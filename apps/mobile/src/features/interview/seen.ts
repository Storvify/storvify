import AsyncStorage from '@react-native-async-storage/async-storage';

// Er en guide eller et spørgsmål lukket én gang på denne enhed, åbner det
// ikke af sig selv igen (webbens lib/guide-seen.ts). Kan lageret ikke læses,
// vises det som før.
export async function seen(key: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(key)) === '1';
  } catch {
    return false;
  }
}

export function markSeen(key: string) {
  void AsyncStorage.setItem(key, '1').catch(() => undefined);
}
