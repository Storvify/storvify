import { GiftCodeSchema } from '@storvify/shared';
import { NextResponse } from 'next/server';
import { appPaths } from '@/lib/app-paths';
import { appUrl } from '@/lib/app-url';

/** storvify.dk/g/{code} → my.storvify.com/gift/{code} */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const parsed = GiftCodeSchema.safeParse((await params).code);
  const target = parsed.success ? appPaths.gift(parsed.data) : '/';
  return NextResponse.redirect(new URL(target, await appUrl()), 307);
}
