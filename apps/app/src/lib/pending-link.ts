/**
 * Et link (gave, invitation, betaling), som venter på, at en ny bruger har
 * oprettet konto og udfyldt sin profil. Signup og /welcome kender det ikke, så
 * det gemmes her, og RequireProfile sender brugeren tilbage bagefter. Kun på
 * denne enhed; lageret kan være slået fra, og så skal man åbne linket igen.
 */
export function pendingLink(key: string) {
  return {
    get(): string | null {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set(value: string | null) {
      try {
        if (value) localStorage.setItem(key, value);
        else localStorage.removeItem(key);
      } catch {
        // Uden lager må brugeren åbne linket igen.
      }
    },
  };
}
