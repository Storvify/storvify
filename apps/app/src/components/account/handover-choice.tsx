import type { HandoverChoices, HandoverOption } from '@storvify/shared';
import { useI18n } from '../../i18n/i18n';

// En færdig bog, familien kan læse: giv den videre, eller slet den også.
// Begge svar ser ens ud, og kun et valg fra "Del bog" er sat på forhånd
// (docs/DOMAIN.md, "Giv bogen videre").
export function HandoverChoice({
  option: { bookId, title, people },
  choices,
  onChoose,
}: {
  option: HandoverOption;
  choices: HandoverChoices;
  onChoose: (toUserId: string | null) => void;
}) {
  const { t } = useI18n();
  const chosen = choices[bookId];
  const names = people.map((person) => ({ id: person.userId, name: person.name ?? person.email ?? '' }));
  const heir = names.find(({ id }) => id === chosen);
  const rows = [
    ...names.map(({ id, name }) => ({ id: id as string | null, label: t('handover.give', { name }) })),
    { id: null, label: t('handover.delete') },
  ];
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-3 text-19 font-bold leading-snug [overflow-wrap:anywhere]">{t('handover.title', { title })}</legend>
      {rows.map(({ id, label }) => (
        <label
          key={id ?? 'delete'}
          className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-[16px] px-4 py-3 ${chosen === id ? 'bg-primary/10' : 'bg-base-200'}`}
        >
          <input
            type="radio"
            name={bookId}
            checked={chosen === id}
            onChange={() => onChoose(id)}
            className="radio radio-primary shrink-0 bg-base-100"
          />
          <span className="min-w-0 font-medium leading-snug [overflow-wrap:anywhere]">{label}</span>
        </label>
      ))}
      {heir && <p className="sv-muted mt-1 text-15 [overflow-wrap:anywhere]">{t('handover.info', { name: heir.name })}</p>}
    </fieldset>
  );
}
