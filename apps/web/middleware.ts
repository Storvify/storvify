import { NextResponse, type NextRequest } from 'next/server';

/**
 * storvify.dk → dansk, storvify.com → engelsk. Domænet bestemmer sproget,
 * så URL'erne forbliver uden /da eller /en.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (/^\/(da|en)(\/|$)/.test(pathname)) return NextResponse.next();

  const host = request.headers.get('host') ?? '';
  const locale = host.endsWith('storvify.com') ? 'en' : 'da';
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === '/' ? '' : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Gave-links, delte bøger, Next-internals og statiske filer håndteres uden sprog-rewrite.
  matcher: ['/((?!g/|b/|api/|_next/|.*\\..*).*)'],
};
