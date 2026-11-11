import type { BookTopics } from '@storvify/shared';
import { useI18n } from '../../i18n/i18n';

// Emnekataloget som afkrydsningsliste, i opsætningen ("Jeg vælger selv") og på
// "Ret emner". Hvert emne viser sit hovedspørgsmål, så man ved, hvad man siger
// ja til. Et emne med svar er låst, og ved det højeste antal kan der ikke
// vælges flere. Antallet står under listen, så grænsen ikke kommer bag på en.
export function TopicList({
  topics,
  selected,
  onChange,
  min,
  max,
}: {
  topics: BookTopics['topics'];
  selected: string[];
  onChange: (selected: string[]) => void;
  min: number;
  max: number;
}) {
  const { t } = useI18n();
  const full = selected.length >= max;

  return (
    <fieldset className="mt-6 flex flex-col gap-2.5 lg:mt-9">
      <legend className="sr-only">{t('topics.legend')}</legend>
      {topics.map((topic) => {
        const checked = selected.includes(topic.key);
        const locked = topic.answered || (!checked && full);
        return (
          <label
            key={topic.key}
            className={`flex items-start gap-3.5 rounded-box border-2 bg-base-200 p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${checked ? 'border-primary' : 'border-base-300'} ${locked ? '' : 'cursor-pointer'}`}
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
              className="checkbox checkbox-primary mt-0.5"
            />
            <span className="flex flex-1 flex-col gap-0.5">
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
      <p role="status" className="mt-2 text-[15px] sv-muted">
        {t('topics.count', { count: selected.length, min, max })}
      </p>
    </fieldset>
  );
}
