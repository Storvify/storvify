import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from './supabase';

// Login med Apple på Android sker i systemets browser med PKCE
// og kommer tilbage på storvify://auth (skal stå under Redirect URLs i Supabase).
// Hos udbyderen er der ingen forskel på login og opret konto. Lukker brugeren
// browseren, sker der intet.
export async function signInWithBrowser(provider: 'apple') {
  const redirectTo = Linking.createURL('auth');
  const { data, error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: true } });
  if (error || !data.url) throw error ?? new Error('Ingen login-url fra Supabase');
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return;
  const code = Linking.parse(result.url).queryParams?.code;
  if (typeof code !== 'string') throw new Error('Ingen kode i redirect');
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) throw exchangeError;
}
