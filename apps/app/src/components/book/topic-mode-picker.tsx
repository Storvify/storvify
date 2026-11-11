import type { TopicMode } from '@storvify/shared';
import type { ComponentType, SVGProps } from 'react';
import { useI18n } from '../../i18n/i18n';
import { CircleCheckIcon, CompassIcon, ListChecksIcon } from '../icons';

const modes: { id: TopicMode; Icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { id: 'suggested', Icon: CompassIcon },
  { id: 'custom', Icon: ListChecksIcon },
];

// "Hjælp mig på vej" eller "Jeg vælger selv" i opsætningen. Samme kort som
// bogtyperne (BookTypePicker), to ved siden af hinanden på desktop.
export function TopicModePicker({
  value,
  onChange,
}: {
  value: TopicMode;
  onChange: (value: TopicMode) => void;
}) {
  const { t } = useI18n();

  return (
    <fieldset className="mt-6 grid auto-rows-fr gap-2.5 lg:mt-9 lg:grid-cols-2 lg:gap-4">
      <legend className="sr-only">{t('flow.topics.title')}</legend>
      {modes.map(({ id, Icon }) => {
        const checked = id === value;
        return (
          <label
            key={id}
            className={`relative flex cursor-pointer items-center gap-3.5 rounded-box border-2 bg-base-200 p-4 transition-colors lg:flex-col lg:items-start lg:p-6 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${checked ? 'border-primary' : 'border-base-300'}`}
          >
            <input
              type="radio"
              name="topic-mode"
              value={id}
              checked={checked}
              onChange={() => onChange(id)}
              className="sr-only"
            />
            <span
              className={`flex size-11 shrink-0 items-center justify-center rounded-full transition-colors lg:size-[52px] ${checked ? 'bg-primary text-primary-content' : 'bg-base-100'}`}
            >
              <Icon className="size-[22px] lg:size-6" />
            </span>
            <span className="flex flex-1 flex-col gap-0.5 lg:gap-1.5">
              <span className="text-lg font-bold leading-snug lg:text-xl">
                {t(`flow.topics.${id}.title`)}
              </span>
              <span className="text-[15px] leading-snug sv-muted lg:text-base">
                {t(`flow.topics.${id}.text`)}
              </span>
            </span>
            <CircleCheckIcon
              className={`size-[22px] shrink-0 lg:absolute lg:top-6 lg:right-6 lg:size-6 ${checked ? '' : 'invisible'}`}
            />
          </label>
        );
      })}
    </fieldset>
  );
}
