import { GiftCodeSchema } from '@storvify/shared';
import { NextResponse } from 'next/server';
import { ENV } from 'varlock/env';

/** storvify.dk/g/{code} → my.storvify.com/gift/{code} */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const parsed = GiftCodeSchema.safeParse((await params).code);
  const target = parsed.success ? `/gift/${parsed.data}` : '/';
  return NextResponse.redirect(new URL(target, ENV.APP_URL), 307);
}
