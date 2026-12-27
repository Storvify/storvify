import { useAdminRefunds } from '@storvify/api-client';
import { formatOrderNumber, RefundStatusSchema, type Refund, type RefundStatus } from '@storvify/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { Card } from '../components/card';
import { RefundDecision, RefundStatusBadge } from '../components/refund-parts';
import { RowsSkeleton } from '../components/skeleton';
import { FilterChips, formatDateTime, LoadState, Pager } from '../components/support-parts';
import { UsersHeader } from '../components/section-header';
import { useI18n } from '../i18n/i18n';
import { paths } from '../lib/paths';
import { formatMoney } from '../lib/format';
import { Spaced } from '../components/spaced';

// Refusioner (#86, docs/DOMAIN.md, "Refusion"), en fane under Brugere. Alle fra staff ser dem; kun en
// superadmin kan godkende og afvise. Nye anmodninger står øverst.
export function Refunds() {
  const { t } = useI18n();
  const [status, setStatus] = useState<RefundStatus | undefined>('requested');
  const [offset, setOffset] = useState(0);
  const refunds = useAdminRefunds({ status, offset });
  const data = refunds.data;

  return (
    <div className="space-y-6">
      <UsersHeader />
      <p className="sv-muted text-[15px]">{t('refunds.lead')}</p>
      <FilterChips
        label={t('refunds.filter')}
        value={status}
        onChange={(value) => {
          setStatus(value);
          setOffset(0);
        }}
        options={[
          ...RefundStatusSchema.options.map((value) => ({
            value,
            label: value === 'requested' && data?.waiting ? `${t(`refunds.status.${value}`)} (${data.waiting})` : t(`refunds.status.${value}`),
          })),
          { value: undefined, label: t('refunds.all') },
        ]}
      />
      {!data ? (
        <LoadState pending={refunds.isPending} error={refunds.error} skeleton={<RowsSkeleton />} />
      ) : (
        <>
          {data.items.length === 0 ? (
            <Card>
              <p className="sv-muted py-6 text-center text-[15px]">
                {t(status === 'requested' ? 'refunds.emptyWaiting' : 'refunds.empty')}
              </p>
            </Card>
          ) : (
            <ul className="space-y-4">
              {data.items.map((refund) => (
                <li key={refund.id}>
                  <RefundCard refund={refund} canApprove={data.canApprove} />
                </li>
              ))}
            </ul>
          )}
          <Pager offset={offset} total={data.total} onChange={setOffset} />
        </>
      )}
    </div>
  );
}

function RefundCard({ refund, canApprove }: { refund: Refund; canApprove: boolean }) {
  const { t, locale } = useI18n();
  const money = (amount: number) => formatMoney(amount, refund.currency, locale);
  const what = t(
    refund.target.kind === 'gift'
      ? 'customers.purchase.gift'
      : refund.title
        ? 'customers.purchase.book'
        : 'customers.purchase.deletedBook',
    { title: refund.title },
  );

  return (
    <Card>
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-lg font-bold tabular-nums">
              {money(refund.amount)}
              <span className="sv-muted text-[15px] font-normal">
                {' '}
                {t(refund.full ? 'refunds.fullOf' : 'refunds.partOf', { paid: money(refund.paid) })}
              </span>
            </p>
            <p className="text-[15px]">
              <Spaced>
                {formatOrderNumber(refund.number)}
                {what}
                {refund.customer && (
                  <Link to={paths.user(refund.customer.id)} className="link">
                    {refund.customer.name ?? refund.customer.email}
                  </Link>
                )}
              </Spaced>
            </p>
          </div>
          <RefundStatusBadge status={refund.status} />
        </div>

        <div className="space-y-1 text-[15px]">
          <p>
            <span className="font-medium">{t(`refunds.reason.${refund.reason}`)}:</span> {refund.note}
          </p>
          <p className="sv-muted text-[13px]">
            {refund.requestedBy
              ? t('refunds.requestedBy', { name: refund.requestedBy, when: formatDateTime(refund.createdAt, locale) })
              : t('refunds.fromStripe', { when: formatDateTime(refund.createdAt, locale) })}
          </p>
          {refund.decidedBy && refund.decidedAt && (
            <p className="sv-muted text-[13px]">
              {t(refund.status === 'rejected' ? 'refunds.rejectedBy' : 'refunds.approvedBy', {
                name: refund.decidedBy,
                when: formatDateTime(refund.decidedAt, locale),
              })}
              {refund.decisionNote && `: ${refund.decisionNote}`}
            </p>
          )}
          {refund.succeededAt && (
            <p className="sv-muted text-[13px]">
              {t('refunds.succeededAt', { when: formatDateTime(refund.succeededAt, locale) })}
            </p>
          )}
          {refund.failureReason && (
            <p className="text-[13px]">{t('refunds.failedBecause', { reason: refund.failureReason })}</p>
          )}
        </div>

        {refund.status === 'requested' && refund.full && (
          <p className="sv-muted text-[13px]">
            {t(refund.target.kind === 'book' ? 'refunds.form.fullBook' : 'refunds.form.fullGift')}
          </p>
        )}
        {refund.status === 'requested' &&
          (canApprove ? (
            <RefundDecision id={refund.id} amount={money(refund.amount)} />
          ) : (
            <p className="sv-muted text-[13px]">{t('refunds.waitingForSuperadmin')}</p>
          ))}
      </div>
    </Card>
  );
}
