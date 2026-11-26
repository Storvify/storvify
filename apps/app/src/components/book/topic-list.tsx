import { TopicGroupSchema, type BookTopics } from '@storvify/shared';
import { useI18n } from '../../i18n/i18n';
import { CheckIcon } from '../icons';

// Emnekataloget som afkrydsningskort, i opsætningen ("Jeg vælger selv") og på
// "Ret emner". Emnerne står under den del af livet, de hører til, og hvert
// emne viser sit hovedspørgsmål, så man ved, hvad man siger ja til. Et emne
// med svar er låst, og ved det højeste antal kan der ikke vælges flere.
// Antallet viser siden selv, tæt på knappen.
export function TopicList({
  topics,
  selected,
  onChange,
  max,
}: {
  topics: BookTopics['topics'];
  selected: string[];
  onChange: (selected: string[]) => void;
  max: number;
}) {
  const { t } = useI18n();
  const full = selected.length >= max;
  const sections = [...TopicGroupSchema.options, null]
    .map((group) => ({ group, topics: topics.filter((topic) => topic.group === group) }))
    .filter((section) => section.topics.length > 0);

  return (
    <fieldset className="@container flex min-w-0 flex-col gap-7 lg:gap-9 lg:short:gap-6">
      <legend className="sr-only">{t('topics.legend')}</legend>
      {sections.map(({ group, topics: groupTopics }) => (
        <section key={group ?? 'other'} className="flex flex-col gap-2.5 lg:gap-3.5 lg:short:gap-2.5">
          {group && <h2 className="sv-eyebrow px-1">{t(`topics.group.${group}`)}</h2>}
          {/* Én kolonne til og med tablet; to først på store skærme. */}
          <div className="grid gap-2.5 lg:gap-3 xl:grid-cols-2">
            {groupTopics.map((topic) => {
              const checked = selected.includes(topic.key);
              const locked = topic.answered || (!checked && full);
              return (
                <label
                  key={topic.key}
                  className={`flex items-start gap-3.5 rounded-box border-2 bg-base-200 p-4 transition-colors lg:p-5 lg:short:py-3.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${checked ? 'border-selected' : 'border-base-300'} ${locked ? '' : 'cursor-pointer'}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={locked}
                    onChange={(event) =>
                      onChange(
                        event.target.checked
                          ? [...selected, topic.key]
                          : selected.filter((key) => key !== topic.key),
                      )
                    }
                    className="sr-only"
                  />
                  <span
                    className={`mt-0.5 flex size-[26px] shrink-0 items-center justify-center rounded-full ${checked ? 'bg-primary text-primary-content' : `border-[1.5px] ${locked ? 'border-base-content/25' : 'border-base-content/60'}`}`}
                  >
                    {checked && <CheckIcon className="size-4" strokeWidth={2.4} />}
                  </span>
                  <span className="flex flex-1 flex-col gap-0.5 lg:gap-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="text-lg font-bold leading-snug">{topic.title}</span>
                      {topic.answered && (
                        <span className="shrink-0 text-sm sv-muted">{t('topics.answered')}</span>
                      )}
                    </span>
                    <span className="text-[15px] leading-snug sv-muted">{topic.question}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </section>
      ))}
    </fieldset>
  );
}
