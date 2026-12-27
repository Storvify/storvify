import { useAdminOrders } from '@storvify/api-client';
import { BookTemplateIdSchema, formatOrderNumber, type AdminOrder } from '@storvify/shared';
import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Card } from '../components/card';
import { SearchBox } from '../components/customer-parts';
import { RowsSkeleton } from '../components/skeleton';
import { Spaced } from '../components/spaced';
import { LoadState, Pager, softButton } from '../components/support-parts';
import { UsersHeader } from '../components/section-header';
import { useI18n } from '../i18n/i18n';
import { formatDate, formatMoney } from '../lib/format';
import { paths } from '../lib/paths';

// Fanen Ordrer under Brugere: alle betalte køb, nyeste først. Et køb bevares,
// når kunden sletter sin konto, og kan så kun findes her. En tabel fra lg og
// op, rækker herunder.
export function Orders() {
  const { t, locale } = useI18n();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const offset = Number(params.get('offset')) || 0;
  const list = useAdminOrders({ q: q || undefined, offset });

  return (
    <div className="space-y-6">
      <UsersHeader />
      <SearchBox value={q} label={t('orders.searchLabel')} onSearch={(value) => setParams(value ? { q: value } : {})} />
      <LoadState pending={list.isPending} error={list.error} skeleton={<RowsSkeleton />} />
      {list.data &&
        (list.data.items.length === 0 ? (
          <Card>
            <p className="sv-muted py-6 text-center">{t('orders.empty')}</p>
          </Card>
        ) : (
          <>
            <div className="hidden overflow-x-auto rounded-box border border-line bg-base-200 lg:block">
              <table className="table text-[15px] tabular-nums">
                <thead>
                  <tr className="sv-muted text-left text-[13px] uppercase tracking-[0.08em]">
                    <th scope="col" className="pl-6 font-medium">
                      {t('customers.order')}
                    </th>
                    <th scope="col" className="pl-8 font-medium">
                      {t('customers.user')}
                    </th>
                    <th scope="col" className="pl-8 font-medium">
                      {t('customers.what')}
                    </th>
                    <th scope="col" className="pl-8 text-right font-medium">
                      {t('customers.amount')}
                    </th>
                    <th scope="col" className="pr-6">
                      <span className="sr-only">{t('customers.actions')}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.items.map((order) => (
                    <tr key={order.id}>
                      <td className="whitespace-nowrap pl-6">
                        <span className="font-medium">{formatOrderNumber(order.number)}</span>
                        <span className="sv-muted block text-[13px]">{formatDate(order.paidAt, locale)}</span>
                      </td>
                      {/* Tager restpladsen og afkorter i stedet for at skubbe tabellen bredere. */}
                      <td className="w-full max-w-0 pl-8">
                        <Buyer order={order} />
                      </td>
                      <td className="whitespace-nowrap pl-8">
                        <What order={order} />
                      </td>
                      <td className="whitespace-nowrap pl-8 text-right">
                        <Amount order={order} />
                      </td>
                      <td className="pr-6 text-right">
                        <StripeLink order={order} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-line overflow-hidden rounded-box border border-line bg-base-200 tabular-nums lg:hidden">
              {list.data.items.map((order) => (
                <li key={order.id} className="flex items-start justify-between gap-3 px-4 py-4 text-[15px]">
                  <div className="min-w-0 space-y-1">
                    <Buyer order={order} />
                    <p>
                      <What order={order} />
                    </p>
                    <p className="sv-muted text-[13px]">
                      <Spaced>
                        {formatOrderNumber(order.number)}
                        {formatDate(order.paidAt, locale)}
                      </Spaced>
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2 text-right">
                    <span>
                      <Amount order={order} />
                    </span>
                    <StripeLink order={order} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        ))}
      {list.data && (
        <Pager
          offset={offset}
          total={list.data.total}
          onChange={(value) => setParams({ ...(q && { q }), ...(value > 0 && { offset: String(value) }) })}
        />
      )}
    </div>
  );
}

/** Kunden med link, eller hvorfor der ikke er nogen. */
function Buyer({ order }: { order: AdminOrder }): ReactNode {
  const { t } = useI18n();
  const { customer } = order;
  if (!customer) {
    // Ældre gavekort kunne købes uden konto, så dér ved vi ikke, om den er slettet.
    return <span className="sv-muted">{t(order.kind === 'book' ? 'orders.deletedUser' : 'orders.noAccount')}</span>;
  }
  return (
    <>
      <Link to={paths.user(customer.id)} className="link link-hover block truncate font-bold">
        {customer.name ?? t('customers.noName')}
      </Link>
      <span className="sv-muted block truncate text-[13px]">{customer.email ?? '–'}</span>
    </>
  );
}

function What({ order }: { order: AdminOrder }): ReactNode {
  const { t } = useI18n();
  if (order.kind === 'gift') {
    return (
      <Link to={paths.giftCard(order.id)} className="link link-hover">
        {t('orders.gift')}
      </Link>
    );
  }
  const known = BookTemplateIdSchema.safeParse(order.template);
  return known.success ? t(`template.${known.data}`) : t('orders.book');
}

function Amount({ order }: { order: AdminOrder }) {
  const { t, locale } = useI18n();
  const { amount, currency, refunded } = order;
  if (amount === null || !currency) return '–';
  return (
    <>
      <span className="font-medium">{formatMoney(amount, currency, locale)}</span>
      {refunded > 0 && (
        <span className="sv-muted block text-[13px]">
          {t('refunds.refunded', { amount: formatMoney(refunded, currency, locale) })}
        </span>
      )}
    </>
  );
}

function StripeLink({ order }: { order: AdminOrder }) {
  if (!order.stripeUrl) return null;
  return (
    <a href={order.stripeUrl} target="_blank" rel="noreferrer" className={`${softButton} btn-sm`}>
      Stripe
    </a>
  );
}
