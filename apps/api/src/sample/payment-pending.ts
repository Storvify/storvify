import { orders, type Db } from '@storvify/db';
import { and, eq, gt, isNotNull, isNull } from 'drizzle-orm';
import type Stripe from 'stripe';

// Stripes sessioner udløber efter et døgn, så ældre ubetalte ordrer kan ikke
// være gennemført.
const SESSION_LIFETIME_MS = 24 * 60 * 60 * 1000;

// Har Stripe gennemført en betaling for bogen, som webhooken endnu ikke har
// markeret betalt? Det markerer ikke bogen betalt (det gør kun webhooken),
// men siden viser ventetiden i stedet for købet, så brugeren ikke betaler igen.
export async function paymentPending(db: Db, stripe: Stripe, bookId: string): Promise<boolean> {
  const open = await db
    .select({ sessionId: orders.stripeSessionId })
    .from(orders)
    .where(
      and(
        eq(orders.bookId, bookId),
        isNull(orders.paidAt),
        isNotNull(orders.stripeSessionId),
        gt(orders.createdAt, new Date(Date.now() - SESSION_LIFETIME_MS)),
      ),
    );
  for (const { sessionId } of open) {
    const session = await stripe.checkout.sessions.retrieve(sessionId!);
    if (session.status === 'complete') return true;
  }
  return false;
}
