// Supabase Auths indstillinger, som web og mobil begge viser og tjekker imod.

/** Mindstelængden for en adgangskode (sat i projektets indstillinger). */
export const PASSWORD_MIN_LENGTH = 8;

/** Skal passe med "Email OTP length" i Supabase (Authentication → Email). */
export const OTP_LENGTH = 6;

/** Supabase afviser en ny kode til samme mail inden for 60 sekunder. */
export const OTP_RESEND_SECONDS = 60;

/**
 * Findes mailen allerede som bekræftet konto, svarer Supabases signUp uden fejl
 * og uden at sende en mail, men med en bruger uden identiteter. Så må appen
 * ikke vise kodetrinnet, for der kommer ingen kode.
 */
export function isExistingAccount(user: { identities?: unknown[] | null } | null): boolean {
  return user?.identities?.length === 0;
}
