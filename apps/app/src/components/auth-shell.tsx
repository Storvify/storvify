import type { ReactNode } from 'react';
import logo from '../assets/logo.png';

// Rammen om login, opret konto og kodetrinnet. På mobil står formularen i et
// kort midt på siden. På desktop står den i venstre kolonne, og billedet fylder
// højre side; billedet hentes kun, når det vises (public/auth.jpg).
export function AuthShell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <main className="flex min-h-dvh flex-col px-4 py-12 lg:px-12 lg:py-10 xl:px-20">
        <img src={logo} alt="Storvify" className="mx-auto h-8 self-center lg:mx-0 lg:self-start" />
        <div className="flex flex-1 flex-col items-center justify-center py-10">
          <section className="w-full max-w-md rounded-box border border-base-300 bg-base-200 p-6 sm:p-8 lg:border-0 lg:bg-transparent lg:p-0">
            {children}
          </section>
          {footer && <p className="mt-6 w-full max-w-md text-center text-lg sv-muted lg:mt-8 lg:text-left">{footer}</p>}
        </div>
      </main>
      <div className="sticky top-0 hidden h-dvh p-3 lg:block">
        <picture>
          {/* Kun desktop: en source uden match giver mobilen et tomt billede at hente. */}
          <source media="(min-width: 64rem)" srcSet="/auth.jpg" />
          <img
            src="data:image/gif;base64,R0lGODlhAQABAAAAACw="
            alt=""
            className="h-full w-full rounded-box object-cover object-[55%_30%]"
          />
        </picture>
      </div>
    </div>
  );
}

// Statusfarver er ikke besluttet i designsystemet, så fejlen bruger
// sekundærfarven som kant og står lige over knappen, den hører til.
export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-[var(--radius-input)] border border-secondary bg-base-100 px-4 py-3">
      {children}
    </p>
  );
}
