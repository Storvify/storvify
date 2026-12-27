// Stierne i appen (apps/app), som landingen linker og viderestiller til.
// Links og Meta Pixel (meta-pixel.tsx) bruger de samme. Ligger uden for
// app-url.ts, fordi pixlen er en klientkomponent, og app-url.ts læser headers.
export const appPaths = {
  home: '/',
  login: '/login',
  signup: '/signup',
  gifts: '/gifts',
  account: '/settings/account',
  gift: (code: string) => `/gift/${code}`,
} as const;
