'use client';

import { useSyncExternalStore } from 'react';

// Appen sætter sv_signed_in under .storvify.com, når brugeren er logget ind
// (apps/app/src/lib/signed-in-hint.ts). Den indeholder ingen session, kun et
// hint. På storvify.dk findes den ikke, så dér vises altid "Log ind".
function isSignedIn() {
  return document.cookie.split('; ').includes('sv_signed_in=1');
}

const subscribe = () => () => {};

export function AccountLink({
  loginHref,
  appHref,
  loginLabel,
  appLabel,
}: {
  loginHref: string;
  appHref: string;
  loginLabel: string;
  appLabel: string;
}) {
  // Serveren kender ikke cookien, så første tegning er altid "Log ind".
  const signedIn = useSyncExternalStore(subscribe, isSignedIn, () => false);

  return (
    <a
      href={signedIn ? appHref : loginHref}
      className="btn btn-ghost h-10 border-2 border-primary-content px-4 text-[15px] font-semibold sm:h-11 sm:px-5 sm:text-base text-primary-content hover:border-primary-content hover:bg-primary-content hover:text-primary"
    >
      {signedIn ? appLabel : loginLabel}
    </a>
  );
}
