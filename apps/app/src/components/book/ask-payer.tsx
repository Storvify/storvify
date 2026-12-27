import { hasStatus, useChangePayerRequest, usePayerRequest } from '@storvify/api-client';
import { AskPayerSchema } from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/i18n';
import { FormError } from '../ui/form-error';

/** Skaberen beder en voksen betale (docs/DOMAIN.md, "En voksen betaler"). */
export function AskPayer({ id, pages }: { id: string; pages: number }) {
  const { t } = useI18n();
  const { data } = usePayerRequest(id);
  const { ask, withdraw } = useChangePayerRequest(id);
  const [email, setEmail] = useState('');
  const [invalid, setInvalid] = useState(false);
  if (!data) return null;
  const { request } = data;

  if (request && !request.declined) {
    return (
      <section role="status" className="flex flex-col items-start gap-1 rounded-3xl bg-base-200 p-5 sm:p-6">
        <h3 className="text-xl font-bold [overflow-wrap:anywhere]">{t('payer.sent', { email: request.email })}</h3>
        <p>{t('payer.sentLead')}</p>
        {withdraw.isError && <FormError>{t('invite.acceptError')}</FormError>}
        <button type="button" disabled={withdraw.isPending} onClick={() => withdraw.mutate()} className="btn mt-3 border-0 bg-base-100 text-base hover:bg-base-300">
          {t('payer.withdraw')}
        </button>
      </section>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = AskPayerSchema.safeParse({ email, pages });
    setInvalid(!parsed.success);
    if (parsed.success) ask.mutate(parsed.data, { onSuccess: () => setEmail('') });
  };
  const error = invalid
    ? t('family.invalidEmail')
    : hasStatus(ask.error, 400)
      ? t('payer.ownEmail')
      : hasStatus(ask.error, 429)
        ? t('payer.tooMany')
        : ask.isError && t('payer.sendError');
  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-base-200 p-5 sm:p-6">
      <div className="flex flex-col gap-1.5">
        <h3 className="text-xl font-bold">{t('payer.askTitle')}</h3>
        <p className="text-base text-pretty">
          {request ? t('payer.declined', { email: request.email }) : t('payer.askLead')}
        </p>
      </div>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex flex-1 flex-col gap-2">
          <span className="text-[15px] font-bold">{t('payer.email')}</span>
          <input
            type="email"
            autoComplete="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="input input-lg w-full text-[17px]"
          />
        </label>
        <button type="submit" disabled={ask.isPending} className="btn btn-primary btn-lg rounded-full text-[17px] font-bold">
          {ask.isPending && <span className="loading loading-spinner loading-sm" />}
          {t('payer.send')}
        </button>
      </form>
      {error && <FormError>{error}</FormError>}
    </section>
  );
}
