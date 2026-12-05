import { StaffRoleSchema } from '@storvify/shared';
import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// undefined = ikke afgjort endnu, null = ingen session.
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));
    return () => data.subscription.unsubscribe();
  }, []);

  return session;
}

/** Om brugeren har en StaffRole (superadmin, admin, developer) i app_metadata. */
export const isStaff = (session: Session) =>
  StaffRoleSchema.safeParse(session.user.app_metadata?.role).success;
