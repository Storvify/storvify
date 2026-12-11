import { SIGNED_IN_COOKIE } from '@storvify/shared';

// Appen sætter sv_signed_in under .storvify.com, når brugeren er logget ind
// (apps/app/src/lib/signed-in-hint.ts). Den indeholder ingen session, kun et
// hint. På storvify.dk findes den ikke, så dér vises altid "Log ind".
//
// Siden er statisk, så serveren kender ikke cookien. Et lille script i <head>
// læser den før første tegning og sætter data-signed-in på <html>, og CSS viser
// den rigtige knap (globals.css). Så skifter knappen ikke, når React er klar.
export const signedInScript = `if(document.cookie.split('; ').includes('${SIGNED_IN_COOKIE}=1'))document.documentElement.dataset.signedIn=''`;

const button =
  'btn h-10 border-2 border-primary-content bg-primary-content px-4 text-[15px] font-semibold text-primary hover:opacity-90 sm:h-11 sm:px-5 sm:text-base';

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
  return (
    <>
      <a href={loginHref} className={`sv-signed-out ${button}`}>
        {loginLabel}
      </a>
      <a href={appHref} className={`sv-signed-in ${button}`}>
        {appLabel}
      </a>
    </>
  );
}
