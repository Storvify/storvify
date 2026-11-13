import { ApiError, useUpdateGiftGreeting } from '@storvify/api-client';
import { GiftGreetingSchema, type Gift } from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/i18n';
import { fieldClass, labelClass } from '../support/support-page';
import { FormError } from '../ui/form-error';
import { EditorButtons, editorClass } from './delivery-editor';

/**
 * Om køberen stadig kan skifte afsender: en mail-gave indtil den er sendt, en
 * print-gave indtil den er indløst (samme regel som api'en).
 */
export function canEditGreeting(gift: Gift): boolean {
  return gift.status === 'scheduled' || (gift.delivery === 'print' && gift.status === 'sent');
}

/** "Skift afsender": navnet nederst på kortet. */
export function GreetingEditor({ gift, onClose }: { gift: Gift; onClose: () => void }) {
  const { t } = useI18n();
  const update = useUpdateGiftGreeting(gift.id);
  const [fromName, setFromName] = useState(gift.fromName);
  const valid = GiftGreetingSchema.safeParse({ fromName, message: gift.message }).success;
  const sent = update.error instanceof ApiError && update.error.status === 409;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    update.mutate({ fromName, message: gift.message }, { onSuccess: onClose });
  };

  return (
    <form onSubmit={submit} className={editorClass}>
      <label className="flex flex-col gap-2">
        <span className={labelClass}>{t('gifts.buy.fromName')}</span>
        <input
          type="text"
          autoComplete="name"
          value={fromName}
          maxLength={80}
          onChange={(e) => setFromName(e.target.value)}
          className={`${fieldClass} h-[52px]`}
        />
      </label>
      {/* En printet gave ændrer sig ikke, når navnet rettes her. */}
      {gift.delivery === 'print' && <span className="sv-muted text-15">{t('gifts.detail.greetingPrinted')}</span>}
      {update.isError && <FormError>{sent ? t('gifts.detail.greetingSent') : t('gifts.detail.editError')}</FormError>}
      <EditorButtons pending={update.isPending} disabled={!valid} onClose={onClose} />
    </form>
  );
}
