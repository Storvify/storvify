import { createClient, type AuthError, type User, type UserAttributes } from '@supabase/supabase-js';
import { ENV } from 'varlock/env';

// En konto fra Google eller Apple har ingen adgangskode, før brugeren opretter
// en i indstillinger. Supabase giver den ikke en email-identitet bagefter, så
// det huskes i user_metadata. Det styrer kun, om der spørges efter den nuværende.
export function hasPassword(user: User): boolean {
  return user.identities?.some((identity) => identity.provider === 'email') === true || user.user_metadata.has_password === true;
}

// Ændrer kontoen efter et tjek af den nuværende adgangskode. Tjekket er et login
// i en separat klient, og ændringen gemmes på den friske session. Brugerens egen
// session røres ikke, og "Secure password change" i Supabase (højst 24 timer
// gammel session) er opfyldt. Den separate session logges ud igen bagefter.
export async function updateWithCurrentPassword(
  email: string,
  current: string,
  attributes: UserAttributes,
): Promise<AuthError | 'wrong-current' | null> {
  const probe = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'storvify.password-check' },
  });
  const signIn = await probe.auth.signInWithPassword({ email, password: current });
  if (signIn.error) return signIn.error.code === 'invalid_credentials' ? 'wrong-current' : signIn.error;
  const { error } = await probe.auth.updateUser(attributes);
  await probe.auth.signOut({ scope: 'local' });
  return error;
}
