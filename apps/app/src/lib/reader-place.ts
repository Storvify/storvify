// Hvor man slap i læseren, husket på enheden (#65). Der gemmes det første
// afsnit på siden, ikke sidetallet, så stedet holder, selv om siderne skulle
// blive delt anderledes. Lageret kan være spærret (privat vindue); så starter
// læseren forfra.
const key = (bookId: string) => `storvify.reader.${bookId}`;

export function readerPlace(bookId: string): string | null {
  try {
    return localStorage.getItem(key(bookId));
  } catch {
    return null;
  }
}

export function saveReaderPlace(bookId: string, paragraphId: string) {
  try {
    localStorage.setItem(key(bookId), paragraphId);
  } catch {
    // Intet gemt; læseren starter forfra næste gang.
  }
}
