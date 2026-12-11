import { NextResponse } from 'next/server';
import { siteUrls } from '@/lib/app-url';
import { redeemHash } from '@/lib/content';

/** storvify.com/indlos → forsiden på dansk med indløs-modalen åben (#indlos). Adressen står i gavemailen. */
export async function GET() {
  return NextResponse.redirect(`${(await siteUrls()).da}/#${redeemHash.da}`, 307);
}
