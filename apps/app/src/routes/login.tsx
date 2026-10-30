import { useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { supabase } from '../lib/supabase';
import { useSession } from '../lib/use-session';

// Pladsholder indtil login med Apple, Google og adgangskode bygges (#11).
export function Login() {
  const session = useSession();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  if (session === undefined) return null;
  if (session) return <Navigate to={from} replace />;

  async function login() {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) setError(error.message);
  }

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-2xl font-semibold">Log ind</h1>
      <button type="button" onClick={login} className="mt-6 rounded-full bg-stone-900 px-6 py-3 text-white">
        Log ind
      </button>
      {error && <p className="mt-4 text-red-600">{error}</p>}
    </main>
  );
}
