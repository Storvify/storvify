// Er en guide, et vink eller et spørgsmål lukket én gang på denne enhed, åbner
// det ikke af sig selv igen. Lageret kan være spærret (privat vindue); så vises
// det som før.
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
    // Intet gemt; det kan åbne igen næste gang.
  }
}
