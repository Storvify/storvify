import type { Theme } from '@storvify/shared';
import { useI18n } from '../../i18n/i18n';
import { CheckIcon } from '../icons';

const themes = [
  { value: 'system', label: 'settings.themeSystem' },
  { value: 'light', label: 'settings.themeLight' },
  { value: 'dark', label: 'settings.themeDark' },
] as const;

// Et lille billede af appen i temaet. data-theme giver eksemplet temaets egne
// farver, uanset hvilket tema siden står i.
function ThemePreview({ theme }: { theme: 'storvify' | 'storvify-dark' }) {
  return (
    <div data-theme={theme} className="flex h-full flex-col gap-[7%] bg-base-100 p-[9%]">
      <div className="flex items-center gap-[6%]">
        <span className="size-2 rounded-full bg-secondary" />
        <span className="h-1.5 w-1/3 rounded-full bg-base-content/70" />
      </div>
      <div className="flex flex-1 flex-col justify-center gap-[10%] rounded-md bg-base-200 px-[9%]">
        <span className="h-1.5 w-3/4 rounded-full bg-base-content/70" />
        <span className="h-1.5 w-1/2 rounded-full bg-base-content/30" />
      </div>
      <span className="h-2.5 w-1/2 self-end rounded-full bg-primary" />
    </div>
  );
}

/**
 * System, Lys og Mørk med et billede af hver. Bruges i Indstillinger og i
 * onboardingen. System viser begge halvdele, fordi det følger enheden.
 */
export function ThemePicker({
  name,
  labelledBy,
  value,
  onChange,
}: {
  name: string;
  labelledBy: string;
  value: Theme;
  onChange: (theme: Theme) => void;
}) {
  const { t } = useI18n();
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="grid grid-cols-3 gap-2 md:gap-4">
      {themes.map(({ value: option, label }) => (
        <label
          key={option}
          className="relative flex cursor-pointer flex-col gap-2.5 rounded-[18px] p-2 has-checked:bg-base-200 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary md:p-3"
        >
          <input
            type="radio"
            name={`${name}-theme`}
            checked={value === option}
            onChange={() => onChange(option)}
            className="absolute size-px opacity-0"
          />
          <div aria-hidden className="relative aspect-[4/3] overflow-hidden rounded-[12px] border border-base-300">
            {option === 'system' ? (
              <>
                <ThemePreview theme="storvify" />
                <div className="absolute inset-0 [clip-path:polygon(100%_0,100%_100%,0_100%)]">
                  <ThemePreview theme="storvify-dark" />
                </div>
              </>
            ) : (
              <ThemePreview theme={option === 'dark' ? 'storvify-dark' : 'storvify'} />
            )}
          </div>
          <span
            className={`flex items-center justify-center gap-1.5 text-15 ${value === option ? 'font-bold' : 'font-medium'}`}
          >
            {value === option && <CheckIcon className="size-4 shrink-0" />}
            {t(label)}
          </span>
        </label>
      ))}
    </div>
  );
}
