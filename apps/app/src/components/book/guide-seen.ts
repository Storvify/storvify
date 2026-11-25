// Er en guide lukket én gang på denne enhed, åbner den ikke af sig selv igen.
// Lageret kan være spærret (privat vindue); så vises den som før.
export function guideSeen(key: string) {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function markGuideSeen(key: string) {
  try {
    localStorage.setItem(key, '1');
  } catch {
    // Intet gemt; guiden kan åbne igen næste gang.
  }
}
