import { NextResponse } from 'next/server';
import { appUrl } from '@/lib/app-url';

/** storvify.com/redeem → my.storvify.com/gifts/redeem, hvor koden fra gavekortet skrives. */
export async function GET() {
  return NextResponse.redirect(new URL('/gifts/redeem', await appUrl()), 307);
}
