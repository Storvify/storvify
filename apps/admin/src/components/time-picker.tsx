import { useI18n } from '../i18n/i18n';

// Samme vælger som kundens i appen (apps/app/src/components/ui/time-picker.tsx).

const HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'));
// Workeren sender hvert 5. minut, så finere valg giver ingen mening.
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

const selectClass = 'select sv-time-select w-full';

/** Klokkeslæt i 24-timers format ("HH:MM"): timer og minutter som to daisyUI-selects. */
export function TimePicker({
  id,
  value,
  onChange,
}: {
  id?: string;
  value: string;
  onChange: (time: string) => void;
}) {
  const { t } = useI18n();
  const [hour, minute] = value.split(':') as [string, string];

  return (
    <div className="grid w-full grid-cols-2 gap-2">
      {/* Timerne har feltets label; minutterne har deres eget navn. */}
      <select id={id} value={hour} onChange={(e) => onChange(`${e.target.value}:${minute}`)} className={selectClass}>
        {HOURS.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
      <select
        value={minute}
        onChange={(e) => onChange(`${hour}:${e.target.value}`)}
        aria-label={t('issue.minute')}
        className={selectClass}
      >
        {MINUTES.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
    </div>
  );
}
