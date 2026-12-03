import type { TopicMode } from '@storvify/shared';
import type { ComponentType, SVGProps } from 'react';
import { useI18n } from '../../i18n/i18n';
import { CompassIcon, ListChecksIcon } from '../icons';

const modes: { id: TopicMode; Icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { id: 'custom', Icon: ListChecksIcon },
  { id: 'suggested', Icon: CompassIcon },
];

// "Jeg vælger selv" eller "Hjælp mig på vej" i opsætningen. En kontakt i to
// dele, så valget af måde ikke ligner emnerne, der står under den. Under
// kontakten står på mobil, hvad den valgte måde betyder; på desktop står det
// i boksen ved siden af. Med `hint` står et "Ny"-mærke
// øverst til højre på "Hjælp mig på vej", så man ser, at vi også kan vælge.
export function TopicModePicker({
  value,
  onChange,
  hint = false,
}: {
  value: TopicMode;
  onChange: (value: TopicMode) => void;
  hint?: boolean;
}) {
  const { t } = useI18n();

  return (
    <fieldset>
      <legend className="sr-only">{t('flow.topics.title')}</legend>
      <div className="grid grid-cols-2 gap-1 rounded-full border border-base-300 bg-base-200 p-1.5 lg:inline-grid">
        {modes.map(({ id, Icon }) => {
          const checked = id === value;
          return (
            <label
              key={id}
              className={`indicator flex h-12 w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full px-3 text-base transition-colors lg:h-13 lg:px-6 lg:text-[17px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${checked ? 'bg-primary font-bold text-primary-content' : 'font-medium hover:bg-base-300/60'}`}
            >
              <input
                type="radio"
                name="topic-mode"
                value={id}
                checked={checked}
                onChange={() => onChange(id)}
                className="sr-only"
              />
              <Icon className="size-[18px] shrink-0 lg:size-5" />
              <span className="lg:hidden">{t(`flow.topics.${id}.short`)}</span>
              <span className="hidden lg:inline">{t(`flow.topics.${id}.title`)}</span>
              {hint && id === 'suggested' && (
                <span className="indicator-item badge badge-secondary badge-sm font-bold">
                  {t('flow.topics.new')}
                </span>
              )}
            </label>
          );
        })}
      </div>
      <p className="mt-3 px-1 text-[15px] leading-snug sv-muted lg:hidden">
        {t(`flow.topics.${value}.text`)}
      </p>
    </fieldset>
  );
}
