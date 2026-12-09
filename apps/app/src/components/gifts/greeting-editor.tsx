import { hasStatus, useUpdateGiftGreeting } from '@storvify/api-client';
import { GiftGreetingSchema, type Gift, GIFT_NAME_MAX } from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/i18n';
import { fieldClass, labelClass } from '../ui/field';
import { FormError } from '../ui/form-error';
import { EditorButtons, editorClass } from './gift-editor';

/** "Skift afsender": navnet nederst på kortet. */
export function GreetingEditor({ gift, onClose }: { gift: Gift; onClose: () => void }) {
  const { t } = useI18n();
  const update = useUpdateGiftGreeting(gift.id);
  const [fromName, setFromName] = useState(gift.fromName);
  const valid = GiftGreetingSchema.safeParse({ fromName, message: gift.message }).success;
  const sent = hasStatus(update.error, 409);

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
          maxLength={GIFT_NAME_MAX}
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
