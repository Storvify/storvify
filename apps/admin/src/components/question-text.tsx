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
            <span key={i} className="font-bold">
              {SAMPLE_VALUES[name]}
            </span>
          );
        }
        return (
          <span
            key={i}
            className={
              known
                ? 'rounded-md bg-base-300 px-1.5 font-mono text-[0.85em]'
                : 'rounded-md bg-secondary px-1.5 font-mono text-[0.85em] text-secondary-content'
            }
          >
            {part}
          </span>
        );
      })}
    </>
  );
}
