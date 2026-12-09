import { createClient } from '@supabase/supabase-js';
import { ENV } from 'varlock/env';

/**
 * Workerens ene Supabase-klient med secret key, til Storage og auth.admin.
 * Ligesom DB er der kun én pr. proces; den holder ingen session.
 */
export const supabase = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/**
 * Brugerens mail fra auth.users. Mangler den, er email null, og reason siger
 * hvorfor, så kalderen selv vælger, om det skal logges eller fejle jobbet.
 */
export async function userEmail(
  userId: string,
): Promise<{ email: string; reason?: undefined } | { email: null; reason: string }> {
  const { data, error } = await supabase.auth.admin.getUserById(userId);
  const email = data.user?.email;
  return email ? { email } : { email: null, reason: error?.message ?? 'no email' };
}
