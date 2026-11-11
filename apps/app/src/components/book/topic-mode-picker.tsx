import type { TopicMode } from '@storvify/shared';
import type { ComponentType, SVGProps } from 'react';
import { useI18n } from '../../i18n/i18n';
import { CompassIcon, ListChecksIcon } from '../icons';

const modes: { id: TopicMode; Icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { id: 'suggested', Icon: CompassIcon },
  { id: 'custom', Icon: ListChecksIcon },
];

// "Hjælp mig på vej" eller "Jeg vælger selv" i opsætningen. En kontakt i to
// dele, så valget af måde ikke ligner emnerne, der står under den. Under
// kontakten står, hvad den valgte måde betyder.
export function TopicModePicker({
  value,
  onChange,
}: {
  value: TopicMode;
  onChange: (value: TopicMode) => void;
}) {
  const { t } = useI18n();

  return (
    <fieldset className="mt-6 lg:mt-9">
      <legend className="sr-only">{t('flow.topics.title')}</legend>
      <div className="grid grid-cols-2 gap-1 rounded-full border border-base-300 bg-base-200 p-1.5 lg:inline-grid">
        {modes.map(({ id, Icon }) => {
          const checked = id === value;
          return (
            <label
              key={id}
              className={`flex h-12 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full px-3 text-base transition-colors lg:h-13 lg:px-6 lg:text-[17px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${checked ? 'bg-primary font-bold text-primary-content' : 'font-medium hover:bg-base-300/60'}`}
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
            </label>
          );
        })}
      </div>
      <p className="mt-3 px-1 text-[15px] leading-snug sv-muted lg:text-base">
        {t(`flow.topics.${value}.text`)}
      </p>
    </fieldset>
  );
}
