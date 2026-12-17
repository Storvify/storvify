import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from './supabase';

// recovering: koden til glemt adgangskode passede og gav en session, men brugeren
// skal vælge en ny adgangskode, før appen åbner (se _layout og (auth)/forgot).
type SessionState = { session: Session | null; loading: boolean; recovering: boolean };
type SessionContextValue = SessionState & { finishRecovery: () => void };

const SessionContext = createContext<SessionContextValue>({
  session: null,
  loading: true,
  recovering: false,
  finishRecovery: () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ session: null, loading: true, recovering: false });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setState((s) => ({ ...s, session: data.session, loading: false })));
    const { data } = supabase.auth.onAuthStateChange((event, session) =>
      setState((s) => ({
        session,
        loading: false,
        recovering: event === 'PASSWORD_RECOVERY' || (s.recovering && !!session),
      })),
    );
    return () => data.subscription.unsubscribe();
  }, []);

  const finishRecovery = () => setState((s) => ({ ...s, recovering: false }));

  return <SessionContext.Provider value={{ ...state, finishRecovery }}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  return useContext(SessionContext);
}

// Brugeren skal altid ende på login. Fejler et globalt log ud (fx uden net),
// rydder vi sessionen på enheden i stedet.
export async function signOut() {
  try {
    const { error } = await supabase.auth.signOut();
    if (error) await supabase.auth.signOut({ scope: 'local' });
  } catch {
    await supabase.auth.signOut({ scope: 'local' });
  }
}
