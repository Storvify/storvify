import { useAdminRefunds, useChangeRefund } from '@storvify/api-client';
import { RefundReasonSchema, type AdminPurchase, type RefundReason, type RefundStatus } from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { useI18n } from '../i18n/i18n';
import { Field, formatMoney } from './customer-parts';
import { alertClass, badgeClass, softButton } from './support-parts';

const refundBadge: Record<RefundStatus, string> = {
  requested: 'bg-secondary text-secondary-content',
  pending: 'bg-base-300',
  succeeded: 'bg-primary text-primary-content',
  rejected: 'border border-base-300 sv-muted',
  failed: 'border border-dashed border-secondary',
};

export function RefundStatusBadge({ status }: { status: RefundStatus }) {
  const { t } = useI18n();
  return <span className={`${badgeClass} ${refundBadge[status]}`}>{t(`refunds.status.${status}`)}</span>;
}

/** Om den, der er logget ind, er superadmin. api'en afgør det; admin spørger bare. */
export function useCanApproveRefunds(): boolean {
  return useAdminRefunds({ status: 'requested' }).data?.canApprove ?? false;
}

// Kroner som tekst til øre. "249", "249,5" og "249.50" er gyldige.
const toOre = (kroner: string) => Math.round(Number(kroner.trim().replace(',', '.')) * 100);

/**
 * Refusionen af et køb på kundens side: hvad der er refunderet, og om en
 * refusion venter. "Refundér" åbner formularen under købet.
 */
export function PurchaseRefund({ purchase }: { purchase: AdminPurchase }) {
  const { t, locale } = useI18n();
  const { refunds } = purchase;
  const currency = purchase.currency ?? 'dkk';
  return (
    <span className="sv-muted block text-[13px]">
      {refunds.refunded > 0 && t('refunds.refunded', { amount: formatMoney(refunds.refunded, currency, locale) })}
      {refunds.open && (
        <>
          {refunds.refunded > 0 && ' · '}
          {t(`refunds.open.${refunds.open}`)}
        </>
      )}
    </span>
  );
}

/**
 * Formularen til en refusion. Beløbet er hele det, der er tilbage, som
 * standard. En superadmins refusion sendes med det samme; ellers venter den
 * på godkendelse. Begge dele bekræftes med et flueben.
 */
export function RefundForm({ purchase, onDone }: { purchase: AdminPurchase; onDone: () => void }) {
  const { t, locale } = useI18n();
  const canApprove = useCanApproveRefunds();
  const { request } = useChangeRefund();
  const currency = purchase.currency ?? 'dkk';
  const max = purchase.refunds.refundable;
  const [kroner, setKroner] = useState(String(max / 100).replace('.', ','));
  const [reason, setReason] = useState<RefundReason>('customer_request');
  const [note, setNote] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const amount = toOre(kroner);
  const validAmount = Number.isFinite(amount) && amount > 0 && amount <= max;
  const full = amount === max && purchase.refunds.refunded === 0;
  const money = formatMoney(validAmount ? amount : 0, currency, locale);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!validAmount || !confirmed) return;
    request.mutate(
      { target: { kind: purchase.kind, id: purchase.id }, amount, reason, note: note.trim() },
      { onSuccess: onDone },
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-box border border-base-300 bg-base-100 p-4 text-left sm:p-5">
      <p className="text-[15px]">{t(canApprove ? 'refunds.form.leadSuperadmin' : 'refunds.form.lead')}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('refunds.form.amount')} hint={t('refunds.form.max', { amount: formatMoney(max, currency, locale) })}>
          <input
            className="input w-full tabular-nums"
            inputMode="decimal"
            required
            value={kroner}
            onChange={(e) => setKroner(e.target.value)}
            aria-invalid={!validAmount}
          />
        </Field>
        <Field label={t('refunds.form.reason')}>
          <select className="select w-full" value={reason} onChange={(e) => setReason(e.target.value as RefundReason)}>
            {RefundReasonSchema.options.map((value) => (
              <option key={value} value={value}>
                {t(`refunds.reason.${value}`)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label={t('refunds.form.note')}>
        <textarea
          className="textarea w-full"
          rows={2}
          required
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <p className="sv-muted text-[13px]">
        {t(full ? (purchase.kind === 'book' ? 'refunds.form.fullBook' : 'refunds.form.fullGift') : 'refunds.form.partial')}
      </p>
      <label className="flex items-start gap-3 text-[15px]">
        <input
          type="checkbox"
          className="checkbox mt-0.5"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        {t(canApprove ? 'refunds.form.confirmSuperadmin' : 'refunds.form.confirm', { amount: money })}
      </label>
      {request.isError && <p className={alertClass}>{t('refunds.error')}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={!validAmount || !confirmed || !note.trim() || request.isPending} className="btn btn-secondary">
          {request.isPending && <span className="loading loading-spinner loading-sm" />}
          {t(canApprove ? 'refunds.form.submitSuperadmin' : 'refunds.form.submit')}
        </button>
        <button type="button" onClick={onDone} className="btn btn-ghost">
          {t('refunds.cancel')}
        </button>
      </div>
    </form>
  );
}

/** Godkend og afvis på en anmodning. Kun en superadmin ser dem. */
export function RefundDecision({ id, amount }: { id: string; amount: string }) {
  const { t } = useI18n();
  const { approve, reject } = useChangeRefund();
  const [mode, setMode] = useState<'approve' | 'reject' | null>(null);
  const [note, setNote] = useState('');
  const pending = approve.isPending || reject.isPending;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={mode === 'approve'}
          onClick={() => setMode(mode === 'approve' ? null : 'approve')}
          className="btn btn-primary btn-sm"
        >
          {t('refunds.approve')}
        </button>
        <button
          type="button"
          aria-pressed={mode === 'reject'}
          onClick={() => setMode(mode === 'reject' ? null : 'reject')}
          className={`${softButton} btn-sm`}
        >
          {t('refunds.reject')}
        </button>
      </div>
      {mode === 'approve' && (
        <div className="space-y-3 rounded-box border border-base-300 bg-base-100 p-4">
          <p className="text-[15px]">{t('refunds.approveLead', { amount })}</p>
          <button type="button" disabled={pending} onClick={() => approve.mutate(id)} className="btn btn-secondary">
            {approve.isPending && <span className="loading loading-spinner loading-sm" />}
            {t('refunds.approveSubmit', { amount })}
          </button>
        </div>
      )}
      {mode === 'reject' && (
        <form
          className="space-y-3 rounded-box border border-base-300 bg-base-100 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            reject.mutate({ id, input: { note: note.trim() } });
          }}
        >
          <Field label={t('refunds.rejectNote')}>
            <textarea
              className="textarea w-full"
              rows={2}
              required
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <button type="submit" disabled={pending || !note.trim()} className={softButton}>
            {t('refunds.rejectSubmit')}
          </button>
        </form>
      )}
      {(approve.isError || reject.isError) && <p className={alertClass}>{t('refunds.error')}</p>}
    </div>
  );
}
