import {
  BookTemplateIdSchema,
  StoryMethodSchema,
  bookPages,
  storyMethod,
  talkMinutes,
  type BookTemplateId,
} from '@storvify/shared';
import { Fragment, type ComponentType, type ReactNode, type SVGProps } from 'react';
import { useI18n } from '../../i18n/i18n';
import { BookOpenIcon, CheckIcon, HeartIcon, MicIcon, UsersIcon } from '../icons';

const icons: Record<BookTemplateId, ComponentType<SVGProps<SVGSVGElement>>> = {
  'one-chapter': HeartIcon,
  'life-story': BookOpenIcon,
  legacy: UsersIcon,
  free: MicIcon,
};

const POINTS = [1, 2, 3] as const;

// Bogtyperne som en liste, delt efter metode: de guidede, hvor vi stiller
// spørgsmålene, og Fortæl frit. Den valgte types tre punkter ("Sådan bliver
// bogen") står i en boks ved siden af på desktop og folder sig ud under valget
// på mobil, så forskellen ses, før man går videre. Radioknapperne er skjulte,
// så piletasterne og skærmlæsere virker som normalt.
export function BookTypePicker({
  value,
  onChange,
}: {
  value: BookTemplateId;
  onChange: (value: BookTemplateId) => void;
}) {
  const { t } = useI18n();

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-10">
      <fieldset className="flex min-w-0 flex-col gap-2.5 lg:gap-3 lg:short:gap-2">
        <legend className="sr-only">{t('flow.type.title')}</legend>
        {StoryMethodSchema.options.map((method, index) => (
          <Fragment key={method}>
            {/* På mobil står de fire bogtyper i én række uden overskrifter. */}
            <h2 className={`sv-eyebrow px-1 max-lg:hidden ${index > 0 ? 'mt-4 lg:short:mt-2' : ''}`}>
              {t(`flow.type.method.${method}`)}
            </h2>
            {BookTemplateIdSchema.options
              .filter((id) => storyMethod(id) === method)
              .map((id) => (
                <TypeOption key={id} id={id} checked={id === value} onChange={() => onChange(id)} />
              ))}
          </Fragment>
        ))}
      </fieldset>

      <aside
        aria-live="polite"
        className="sv-panel sv-panel-light sticky top-20 hidden flex-col rounded-box bg-primary p-9 text-primary-content lg:flex lg:short:p-7"
      >
        <span className="sv-eyebrow">{t('flow.type.details')}</span>
        <h2 className="mt-2.5 text-[28px] font-bold leading-tight">
          {t(`bookType.${value}.title`)}
        </h2>
        <ul className="mt-6">
          {POINTS.map((n) => (
            <li key={n} className="flex gap-3.5 border-t border-primary-content/15 py-3.5">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-content/15">
                <CheckIcon className="size-3.5" strokeWidth={2.4} />
              </span>
              <span className="text-[17px] leading-normal">{t(`bookType.${value}.point${n}`)}</span>
            </li>
          ))}
        </ul>
        {/* Hvor stor bogen bliver, og hvor længe man cirka skal fortælle,
            før den kan samles (talkMinutes, samme regel som "Gør klar til bogen").
            Minutterne er tale talt i ord (130 i minuttet), så linjen under siger
            ærligt, at pauser og tænketid kommer oveni. */}
        <div className="mt-6 flex flex-wrap gap-2">
          <Fact icon={<BookOpenIcon className="size-4" />}>
            {t('bookType.pages', { pages: bookPages(value) })}
          </Fact>
          <Fact icon={<MicIcon className="size-4" />}>
            {t('bookType.minutes', { minutes: talkMinutes(value) })}
          </Fact>
        </div>
        <p className="mt-3 text-15 leading-normal text-primary-content/75">{t('bookType.minutesNote')}</p>
      </aside>
    </div>
  );
}

// Et lille mærke nederst i boksen med et tal om bogen.
function Fact({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 rounded-selector bg-primary-content/15 px-2.5 py-1.5 text-sm font-medium">
      {icon}
      {children}
    </span>
  );
}

function TypeOption({
  id,
  checked,
  onChange,
}: {
  id: BookTemplateId;
  checked: boolean;
  onChange: () => void;
}) {
  const { t } = useI18n();
  const Icon = icons[id];

  return (
    <div
      className={`rounded-box border-2 bg-base-200 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${checked ? 'border-selected' : 'border-base-300'}`}
    >
      <label className="flex cursor-pointer items-center gap-3.5 p-4 lg:gap-[18px] lg:px-6 lg:py-5 lg:short:py-3.5">
        <input
          type="radio"
          name="book-type"
          value={id}
          checked={checked}
          onChange={onChange}
          className="sr-only"
        />
        <span
          className={`flex size-11 shrink-0 items-center justify-center rounded-full transition-colors lg:size-[52px] lg:short:size-11 ${checked ? 'bg-primary text-primary-content' : 'bg-base-100'}`}
        >
          <Icon className="size-[22px]" />
        </span>
        <span className="flex flex-1 flex-col gap-0.5 lg:gap-1">
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="text-lg font-bold leading-snug lg:text-xl">
              {t(`bookType.${id}.title`)}
            </span>
            {id === 'one-chapter' && (
              <span className="hidden rounded-selector bg-secondary/20 px-2.5 py-0.5 text-[13px] font-medium lg:inline">
                {t('bookType.one-chapter.tag')}
              </span>
            )}
          </span>
          <span className="text-[15px] leading-snug text-pretty sv-muted lg:text-base">
            {t(`bookType.${id}.text`)}
          </span>
        </span>
        {/* Samme flueben som emnerne (topic-list.tsx). */}
        <span
          aria-hidden
          className={`flex size-[26px] shrink-0 items-center justify-center rounded-full ${checked ? 'bg-primary text-primary-content' : 'border-[1.5px] border-base-content/60'}`}
        >
          {checked && <CheckIcon className="size-4" strokeWidth={2.4} />}
        </span>
      </label>

      {/* Mobil: punkterne folder sig ud under valget. Desktop har dem i boksen. */}
      {checked && (
        <div className="flex flex-col gap-2.5 px-4 pb-4 pl-[74px] lg:hidden">
          {id === 'one-chapter' && (
            <span className="self-start rounded-selector bg-secondary/20 px-2.5 py-0.5 text-[13px] font-medium">
              {t('bookType.one-chapter.tag')}
            </span>
          )}
          <ul className="flex flex-col gap-2.5">
            {POINTS.map((n) => (
              <li key={n} className="flex gap-2.5 text-[15px] leading-normal">
                <CheckIcon className="mt-1 size-4 shrink-0" strokeWidth={2.2} />
                {t(`bookType.${id}.point${n}`)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
