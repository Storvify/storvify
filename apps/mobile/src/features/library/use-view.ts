import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

// Kort eller liste, som på web. Valget huskes på enheden.
export type LibraryView = 'grid' | 'list';
const VIEW_KEY = 'storvify.library.view';

export function useView(): [LibraryView, (view: LibraryView) => void] {
  const [view, setView] = useState<LibraryView>('grid');
  useEffect(() => {
    AsyncStorage.getItem(VIEW_KEY).then(
      (saved) => saved === 'list' && setView('list'),
      () => undefined,
    );
  }, []);
  function choose(next: LibraryView) {
    setView(next);
    void AsyncStorage.setItem(VIEW_KEY, next).catch(() => undefined);
  }
  return [view, choose];
}
