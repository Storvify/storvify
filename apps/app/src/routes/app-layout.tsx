import { Navigate, NavLink, Outlet, useLocation } from 'react-router';
import logo from '../assets/logo.png';
import { supabase } from '../lib/supabase';
import { useSession } from '../lib/use-session';

export function AppLayout() {
  const session = useSession();
  const location = useLocation();

  if (session === undefined) return null;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return (
    <div className="min-h-dvh bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <nav className="mx-auto flex max-w-5xl items-center gap-6 px-4 py-3">
          <img src={logo} alt="Storvify" className="h-6" />
          <NavLink to="/library" className="text-sm text-stone-600 aria-[current=page]:text-stone-900">
            Bibliotek
          </NavLink>
          <button
            type="button"
            onClick={() => supabase.auth.signOut()}
            className="ml-auto text-sm text-stone-600"
          >
            Log ud
          </button>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
