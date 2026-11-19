// En invitation til en bog, som venter på, at en ny bruger har oprettet konto
// og udfyldt sin profil. Samme idé som pending-gift: RequireProfile sender
// brugeren tilbage til /invite/{token} bagefter. Kun på denne enhed.
const KEY = 'sv_pending_invite';

export function getPendingInvite(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setPendingInvite(token: string | null) {
  try {
    if (token) localStorage.setItem(KEY, token);
    else localStorage.removeItem(KEY);
  } catch {
    // Uden lager må brugeren åbne linket igen.
  }
}
