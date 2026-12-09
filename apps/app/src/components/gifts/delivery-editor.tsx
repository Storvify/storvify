import { hasStatus, useUpdateGiftDelivery } from '@storvify/api-client';
import { giftLastDeliverOn, giftToday, isGiftDeliverOnValid, UpdateGiftDeliverySchema, type Gift } from '@storvify/shared';
import { useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/i18n';
import { fieldClass, labelClass } from '../ui/field';
import { DatePicker } from '../ui/date-picker';
import { FormError } from '../ui/form-error';
import { TimePicker } from '../ui/time-picker';
import { EditorButtons, editorClass } from './gift-editor';

/** "Skift tidspunkt": køberen flytter en planlagt gave til en anden dag eller et andet klokkeslæt. */
export function DeliveryEditor({ gift, onClose }: { gift: Gift; onClose: () => void }) {
  const { t } = useI18n();
  const update = useUpdateGiftDelivery(gift.id);
  const [deliverOn, setDeliverOn] = useState(gift.deliverOn);
  const [deliverTime, setDeliverTime] = useState(gift.deliverTime);
  const today = giftToday();
  const valid =
    UpdateGiftDeliverySchema.safeParse({ deliverOn, deliverTime }).success && isGiftDeliverOnValid(deliverOn, today);
  // 409: gaven er sendt i mellemtiden.
  const sent = hasStatus(update.error, 409);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    update.mutate({ deliverOn, deliverTime }, { onSuccess: onClose });
  };

  return (
    <form onSubmit={submit} className={editorClass}>
      {/* Side om side, når feltet er bredt nok; ellers (mobil og det smalle panel) på hver sin linje, så datoen kan stå helt. */}
      <div className="flex flex-col gap-4 @[26rem]:grid @[26rem]:grid-cols-[minmax(0,1fr)_12rem] @[26rem]:gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <label htmlFor={`${gift.id}-on`} className={labelClass}>
            {t('gifts.buy.deliverOn')}
          </label>
          <DatePicker
            id={`${gift.id}-on`}
            value={deliverOn}
            min={today}
            max={giftLastDeliverOn(today)}
            onChange={setDeliverOn}
            className={`${fieldClass} h-[52px]`}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <label htmlFor={`${gift.id}-time`} className={labelClass}>
            {t('gifts.buy.deliverTime')}
          </label>
          <TimePicker
            id={`${gift.id}-time`}
            value={deliverTime}
            onChange={setDeliverTime}
          />
        </div>
      </div>
      <span className="sv-muted text-15">{t('gifts.buy.deliverOnHint')}</span>
      {update.isError && <FormError>{sent ? t('gifts.detail.editSent') : t('gifts.detail.editError')}</FormError>}
      <EditorButtons pending={update.isPending} disabled={!valid} onClose={onClose} />
    </form>
  );
}
