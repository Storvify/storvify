import { SIGNED_IN_COOKIE } from '@storvify/shared';
import { supabase } from './supabase';

// Landingen kan ikke se sessionen (den ligger kun i appens lager), så appen
// sætter en cookie uden hemmeligheder, som landingen læser for at vise
// "Gå til mine bøger" i stedet for "Log ind". Den deles kun under
// .storvify.com; storvify.dk kan ikke læse den. Lokalt deler localhost
// cookies på tværs af porte, så domænet udelades.
const MAX_AGE = 60 * 60 * 24 * 30;

function write(value: string, maxAge: number) {
  const { hostname, protocol } = window.location;
  const domain = hostname.endsWith('storvify.com') ? '; Domain=.storvify.com' : '';
  const secure = protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${SIGNED_IN_COOKIE}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax${domain}${secure}`;
}

export function syncSignedInHint() {
  supabase.auth.onAuthStateChange((_event, session) => {
    if (session) write('1', MAX_AGE);
    else write('', 0);
  });
}
