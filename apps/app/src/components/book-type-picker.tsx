import { BookTemplateIdSchema, type BookTemplateId } from '@storvify/shared';
import type { ComponentType, SVGProps } from 'react';
import { useI18n } from '../i18n/i18n';
import {
  BookOpenIcon,
  BriefcaseIcon,
  CircleCheckIcon,
  HeartIcon,
  HomeIcon,
  UsersIcon,
} from './icons';

const icons: Record<BookTemplateId, ComponentType<SVGProps<SVGSVGElement>>> = {
  'life-story': BookOpenIcon,
  childhood: HomeIcon,
  'love-story': HeartIcon,
  'working-life': BriefcaseIcon,
  legacy: UsersIcon,
};

// Bogtyperne som valgkort (designet "Storvify - Start/StoryFlow", trin 3).
// Radioknapperne er skjulte, så piletasterne og skærmlæsere virker som normalt.
export function BookTypePicker({
  value,
  onChange,
}: {
  value: BookTemplateId;
  onChange: (value: BookTemplateId) => void;
}) {
  const { t } = useI18n();

  return (
    // auto-rows-fr: alle kort er lige høje, uanset om beskrivelsen fylder én eller to linjer.
    <fieldset className="mt-6 grid auto-rows-fr gap-2.5">
      <legend className="sr-only">{t('flow.type.title')}</legend>
      {BookTemplateIdSchema.options.map((id) => {
        const Icon = icons[id];
        const checked = id === value;
        return (
          <label
            key={id}
            className={`flex cursor-pointer items-center gap-3.5 rounded-box border-2 bg-base-200 p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${checked ? 'border-primary' : 'border-base-300'}`}
          >
            <input
              type="radio"
              name="book-type"
              value={id}
              checked={checked}
              onChange={() => onChange(id)}
              className="sr-only"
            />
            <span
              className={`flex size-11 shrink-0 items-center justify-center rounded-full transition-colors ${checked ? 'bg-primary text-primary-content' : 'bg-base-100'}`}
            >
              <Icon className="size-[22px]" />
            </span>
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-lg font-bold leading-snug">{t(`bookType.${id}.title`)}</span>
              <span className="text-[15px] leading-snug sv-muted">{t(`bookType.${id}.text`)}</span>
            </span>
            {/* Pladsen er der altid, så teksten ikke flytter sig, når kortet vælges. */}
            <CircleCheckIcon className={`size-[22px] shrink-0 ${checked ? '' : 'invisible'}`} />
          </label>
        );
      })}
    </fieldset>
  );
}
