import { NextResponse } from 'next/server';
import { siteUrls } from '@/lib/app-url';
import { redeemHash } from '@/lib/content';

/** storvify.com/redeem → forsiden på engelsk med indløs-modalen åben (#redeem). Adressen står i gavemailen. */
export async function GET() {
  return NextResponse.redirect(`${(await siteUrls()).en}/#${redeemHash.en}`, 307);
}
