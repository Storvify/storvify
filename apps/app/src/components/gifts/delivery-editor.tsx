import { ApiError, useUpdateGiftDelivery } from '@storvify/api-client';
import { giftToday, UpdateGiftDeliverySchema, type Gift } from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/i18n';
import { fieldClass, labelClass } from '../support/support-page';
import { FormError } from '../ui/form-error';

/** "Skift tidspunkt": køberen flytter en planlagt gave til en anden dag eller et andet klokkeslæt. */
export function DeliveryEditor({ gift, onClose }: { gift: Gift; onClose: () => void }) {
  const { t } = useI18n();
  const update = useUpdateGiftDelivery(gift.id);
  const [deliverOn, setDeliverOn] = useState(gift.deliverOn);
  const [deliverTime, setDeliverTime] = useState(gift.deliverTime);
  const today = giftToday();
  const valid = UpdateGiftDeliverySchema.safeParse({ deliverOn, deliverTime }).success && deliverOn >= today;
  // 409: gaven er sendt i mellemtiden.
  const sent = update.error instanceof ApiError && update.error.status === 409;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    update.mutate({ deliverOn, deliverTime }, { onSuccess: onClose });
  };

  return (
    <form onSubmit={submit} className={editorClass}>
      <div className="grid grid-cols-[minmax(0,1fr)_10.5rem] gap-3">
        <label className="flex min-w-0 flex-col gap-2">
          <span className={labelClass}>{t('gifts.buy.deliverOn')}</span>
          <input
            type="date"
            value={deliverOn}
            min={today}
            onChange={(e) => setDeliverOn(e.target.value)}
            className={`${fieldClass} h-[52px]`}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-2">
          <span className={labelClass}>{t('gifts.buy.deliverTime')}</span>
          <input
            type="time"
            value={deliverTime}
            onChange={(e) => setDeliverTime(e.target.value)}
            className={`${fieldClass} h-[52px]`}
          />
        </label>
      </div>
      <span className="sv-muted text-15">{t('gifts.buy.deliverOnHint')}</span>
      {update.isError && <FormError>{sent ? t('gifts.detail.editSent') : t('gifts.detail.editError')}</FormError>}
      <EditorButtons pending={update.isPending} disabled={!valid} onClose={onClose} />
    </form>
  );
}

// Fælles for formularerne, der retter en gave efter købet.
export const editorClass = 'flex w-full max-w-[640px] flex-col gap-4 rounded-[18px] bg-base-200 p-5 text-left';

export function EditorButtons({ pending, disabled, onClose }: { pending: boolean; disabled: boolean; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <div className="flex gap-3">
      <button type="submit" disabled={disabled || pending} className="btn btn-primary h-12 rounded-full px-6 text-17 font-bold">
        {pending && <span className="loading loading-spinner loading-sm" />}
        {t('gifts.detail.editSave')}
      </button>
      <button type="button" onClick={onClose} className="btn btn-ghost h-12 rounded-full px-6 text-17 font-bold">
        {t('gifts.detail.editCancel')}
      </button>
    </div>
  );
}
