import { useI18n } from '../../i18n/i18n';

const HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'));
// Workeren sender hvert 5. minut, så finere valg giver ingen mening.
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

// daisyUI's select, i samme højde og runding som de andre felter i formularen.
// sv-time-select (index.css) gør listen lige så bred som feltet.
const selectClass = 'select sv-time-select h-[52px] w-full rounded-[12px] px-3 text-17';

/**
 * Klokkeslæt i 24-timers format ("HH:MM"), uanset browserens sprog: timer og
 * minutter som to daisyUI-selects. Et ældre klokkeslæt, der ikke går op i 5
 * minutter, står stadig som valg.
 */
export function TimePicker({
  id,
  value,
  onChange,
  ...aria
}: {
  id?: string;
  value: string;
  onChange: (time: string) => void;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}) {
  const { t } = useI18n();
  const [hour, minute] = value.split(':') as [string, string];
  const minutes = MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort();

  return (
    <div className="grid w-full max-w-[14rem] grid-cols-2 gap-2">
      {/* Timerne har feltets label; minutterne har deres eget navn. */}
      <select
        id={id}
        value={hour}
        onChange={(e) => onChange(`${e.target.value}:${minute}`)}
        {...aria}
        className={selectClass}
      >
        {HOURS.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
      <select
        value={minute}
        onChange={(e) => onChange(`${hour}:${e.target.value}`)}
        aria-label={t('gifts.buy.minute')}
        {...aria}
        className={selectClass}
      >
        {minutes.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
    </div>
  );
}
