import { useI18n } from '../../i18n/i18n';

// Fælles for formularerne, der retter en gave efter købet.
export const editorClass = '@container flex w-full max-w-[640px] flex-col gap-4 rounded-[18px] bg-base-200 p-5 text-left';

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
