import { isAuthApiError, type Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// undefined = ikke afgjort endnu, null = ingen session.
// getSession læser kun browserens lager, så en slettet eller spærret bruger
// ville være logget ind, til tokenet udløber. getUser spørger Auth-serveren;
// afviser den brugeren, logges der ud lokalt. Netværksfejl logger ikke ud.
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) {
        const { error } = await supabase.auth.getUser();
        if (isAuthApiError(error)) {
          await supabase.auth.signOut({ scope: 'local' });
          setSession(null);
          return;
        }
      }
      setSession(data.session);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));
    return () => data.subscription.unsubscribe();
  }, []);

  return session;
}
