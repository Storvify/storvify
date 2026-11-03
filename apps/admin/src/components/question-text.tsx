import { QUESTION_VARIABLES } from '@storvify/shared';
import { Fragment } from 'react';
import { SAMPLE_VALUES } from '../lib/question-hints';

// Et spørgsmål med variablerne fremhævet. Med `sample` er de udfyldt med
// eksempelværdier, så man kan høre, hvordan spørgsmålet lyder.
export function QuestionText({ text, sample = false }: { text: string; sample?: boolean }) {
  const parts = text.split(/(\{[^{}]+\})/g);
  return (
    <>
      {parts.map((part, i) => {
        const name = part.match(/^\{([^{}]+)\}$/)?.[1];
        if (!name) return <Fragment key={i}>{part}</Fragment>;
        const known = (QUESTION_VARIABLES as readonly string[]).includes(name);
        if (sample && known) {
          return (
            <span key={i} className="font-medium text-blue-700 dark:text-blue-300">
              {SAMPLE_VALUES[name]}
            </span>
          );
        }
        return (
          <span
            key={i}
            className={
              known
                ? 'rounded-md bg-blue-50 px-1 font-mono text-[0.85em] text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                : 'rounded-md bg-red-50 px-1 font-mono text-[0.85em] text-red-700 dark:bg-red-500/15 dark:text-red-300'
            }
          >
            {part}
          </span>
        );
      })}
    </>
  );
}
