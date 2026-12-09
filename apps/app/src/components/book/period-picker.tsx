import {
  bookMinutes,
  bookPages,
  OWN_PERIOD,
  OWN_PERIOD_MINUTES,
  topicEnoughMinutes,
  type BookTopics,
  OWN_TITLE_MAX,
} from '@storvify/shared';
import type { ComponentType, ReactNode, SVGProps } from 'react';
import { useI18n } from '../../i18n/i18n';
import {
  BabyIcon,
  BookOpenIcon,
  BriefcaseIcon,
  CheckIcon,
  HeartIcon,
  MusicIcon,
  PencilIcon,
  ToyIcon,
} from '../icons';

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

// Små mærker med bogen i tal: en tonet flade uden kant. Farven sættes, hvor
// de står (i "Bogens indhold" på desktop, under listen på mobil).
const CHIP = 'inline-block rounded-full px-2.5 py-1 text-[13px] leading-none';

// Et ikon pr. periode. En periode, appen ikke kender endnu, får en bog.
const icons: Record<string, Icon> = {
  childhood: ToyIcon,
  teens: MusicIcon,
  love: HeartIcon,
  work: BriefcaseIcon,
  parenthood: BabyIcon,
  [OWN_PERIOD]: PencilIcon,
};

// Emnetrinnet, når bogen handler om én periode (Ét kapitel af livet fra
// version 3): perioderne som radiokort med et ikon og kun titlen, så et
// eksempelspørgsmål ikke får nogen til at fravælge en periode, der rummer
// meget mere. Til sidst "Din egen periode", hvor man selv skriver navnet og
// får at vide, hvornår spørgsmålene kommer. Ved siden af står bogens
// indhold: den valgte periode og de faste kapitler om den, så man ser, hvad
// bogen bliver. Kapitlerne skifter titel med perioden (fx "Hverdagen som
// barn"), ligesom i resten af bogen. Ved hvert kapitel står, hvor lang tid
// det cirka tager at fortælle, og nederst står bogen i tal. Tallene kommer fra samme regler som
// resten af appen (bookPages, bookMinutes, topicEnoughMinutes). Kun på
// desktop; på mobil står kun tallene, under listen.
export function PeriodPicker({
  periods,
  fixed,
  value,
  name,
  onChange,
  onName,
  templateId,
}: {
  periods: BookTopics['topics'];
  fixed: BookTopics['fixed'];
  value: string | null;
  name: string;
  onChange: (value: string) => void;
  onName: (name: string) => void;
  templateId: string;
}) {
  const { t } = useI18n();
  const own = value === OWN_PERIOD;
  const chosen = own ? name.trim() : periods.find((period) => period.key === value)?.title;
  const chapters = fixed.length + 1;
  const perChapter = Math.round(topicEnoughMinutes(templateId, chapters));
  const numbers = [
    t('flow.period.pages', { pages: bookPages(templateId) }),
    t('flow.period.chapters', { count: chapters }),
    t('flow.period.minutes', { minutes: Math.round(bookMinutes(templateId)) }),
  ];

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-10">
      <div className="flex min-w-0 flex-col gap-4">
        <fieldset className="flex min-w-0 flex-col gap-2.5 lg:gap-3 lg:short:gap-2">
          <legend className="sr-only">{t('flow.period.title')}</legend>
          {periods.map((period) => (
            <PeriodOption
              key={period.key}
              value={period.key}
              title={period.title}
              checked={period.key === value}
              onChange={() => onChange(period.key)}
            />
          ))}
          <PeriodOption
            value={OWN_PERIOD}
            title={t('flow.period.own.title')}
            text={t('flow.period.own.text', { minutes: OWN_PERIOD_MINUTES })}
            checked={own}
            onChange={() => onChange(OWN_PERIOD)}
          >
            <label className="flex flex-col gap-2">
              <span className="text-[15px] font-bold">{t('flow.period.own.label')}</span>
              <input
                type="text"
                value={name}
                onChange={(event) => onName(event.target.value)}
                maxLength={OWN_TITLE_MAX}
                autoFocus
                placeholder={t('flow.period.own.placeholder')}
                className="input input-lg w-full bg-base-100 text-[17px]"
              />
            </label>
          </PeriodOption>
        </fieldset>
        <ul aria-label={t('flow.period.numbers')} className="flex flex-wrap gap-2 lg:hidden">
          {numbers.map((number) => (
            <li key={number} className={`${CHIP} bg-base-200`}>
              {number}
            </li>
          ))}
        </ul>
      </div>

      <aside
        aria-live="polite"
        className="sv-panel sv-panel-light hidden flex-col rounded-box bg-primary p-6 text-primary-content lg:sticky lg:top-20 lg:flex lg:p-9 lg:short:p-7"
      >
        <span className="sv-eyebrow">{t('flow.topics.contents')}</span>
        <ol className="mt-4">
          {[
            chosen || t('flow.period.chosen'),
            ...fixed.map((chapter) => (value && chapter.periods[value]) || chapter.title),
          ].map((title, index) => (
            <li
              key={index}
              className="flex items-baseline gap-3.5 border-t border-primary-content/15 py-3 text-[17px] leading-snug"
            >
              <span aria-hidden className="w-7 shrink-0 font-bold sv-muted">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span
                className={`min-w-0 flex-1 ${index === 0 && !chosen ? 'sv-muted' : 'font-medium'}`}
              >
                {title}
              </span>
              <span className="shrink-0 text-[13px] tabular-nums sv-muted">
                {t('flow.period.chapterMinutes', { minutes: perChapter })}
              </span>
            </li>
          ))}
        </ol>
        <ul aria-label={t('flow.period.numbers')} className="mt-5 flex flex-wrap gap-2">
          {numbers.map((number) => (
            <li key={number} className={`${CHIP} bg-primary-content/8`}>
              {number}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}

// Samme kort som bogtyperne (book-type-picker.tsx), med ikonet i en cirkel,
// der bliver farvet, når perioden er valgt. `text` er kun på ens egen
// periode, og `children` står under kortet, når det er valgt (feltet til
// navnet).
function PeriodOption({
  value,
  title,
  text,
  checked,
  onChange,
  children,
}: {
  value: string;
  title: string;
  text?: string;
  checked: boolean;
  onChange: () => void;
  children?: ReactNode;
}) {
  const Icon = icons[value] ?? BookOpenIcon;
  return (
    <div
      className={`rounded-box border-2 bg-base-200 transition-colors has-[input[type=radio]:focus-visible]:outline-2 has-[input[type=radio]:focus-visible]:outline-offset-2 has-[input[type=radio]:focus-visible]:outline-primary ${checked ? 'border-selected' : 'border-base-300'}`}
    >
      <label className="flex cursor-pointer items-center gap-3.5 p-4 lg:gap-[18px] lg:px-6 lg:py-5 lg:short:py-3.5">
        <input
          type="radio"
          name="period"
          value={value}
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
          <span className="text-lg font-bold leading-snug lg:text-xl">{title}</span>
          {text && (
            <span className="text-[15px] leading-snug text-pretty sv-muted lg:text-base">
              {text}
            </span>
          )}
        </span>
        <span
          aria-hidden
          className={`flex size-[26px] shrink-0 items-center justify-center rounded-full ${checked ? 'bg-primary text-primary-content' : 'border-[1.5px] border-base-content/60'}`}
        >
          {checked && <CheckIcon className="size-4" strokeWidth={2.4} />}
        </span>
      </label>
      {checked && children && <div className="px-4 pb-4 lg:px-6 lg:pb-5">{children}</div>}
    </div>
  );
}
