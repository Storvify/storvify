import { NextResponse, type NextRequest } from 'next/server';
import { localeFromHost } from '@/lib/host-locale';

/**
 * storvify.dk → dansk, storvify.com → engelsk. Domænet bestemmer sproget,
 * så URL'erne forbliver uden /da eller /en.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (/^\/(da|en)(\/|$)/.test(pathname)) return NextResponse.next();

  const locale = localeFromHost(request.headers.get('host') ?? '');
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === '/' ? '' : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Gave-links (også /indlos og /redeem), delte bøger, Next-internals og statiske filer håndteres uden sprog-rewrite.
  matcher: ['/((?!g/|b/|indlos|redeem|api/|_next/|.*\\..*).*)'],
};
