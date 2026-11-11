// En gavekode, som venter på, at en ny bruger har oprettet konto og udfyldt
// sin profil. Signup og /welcome kender ikke gaven, så koden gemmes her, og
// RequireProfile sender brugeren tilbage til gaven bagefter. Kun på denne
// enhed; lageret kan være slået fra, og så skal man åbne linket igen.
const KEY = 'sv_pending_gift';

export function getPendingGift(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setPendingGift(code: string | null) {
  try {
    if (code) localStorage.setItem(KEY, code);
    else localStorage.removeItem(KEY);
  } catch {
    // Uden lager må brugeren åbne linket igen.
  }
}
