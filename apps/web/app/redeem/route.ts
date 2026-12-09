import { NextResponse } from 'next/server';
import { appPaths } from '@/lib/app-paths';
import { appUrl } from '@/lib/app-url';

/** storvify.com/redeem → my.storvify.com/gifts/redeem, hvor koden fra gavekortet skrives. */
export async function GET() {
  return NextResponse.redirect(new URL(appPaths.redeem, await appUrl()), 307);
}
