import { NavLink, Outlet } from 'react-router';

export function AppLayout() {
  return (
    <div className="min-h-dvh bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <nav className="mx-auto flex max-w-5xl items-center gap-6 px-4 py-3">
          <span className="font-semibold">Storvify</span>
          <NavLink to="/library" className="text-sm text-stone-600 aria-[current=page]:text-stone-900">
            Bibliotek
          </NavLink>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
