import {
  ContactTopicSchema,
  ThreadOriginFilterSchema,
  type ContactTopic,
  type ThreadOriginFilter,
} from '@storvify/shared';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useI18n } from '../i18n/i18n';
import { CloseIcon, SearchIcon } from './icons';

export type ThreadSearchValue = { q?: string; topic?: ContactTopic; origin?: ThreadOriginFilter };

type Tag = { key: 'topic'; value: ContactTopic } | { key: 'origin'; value: ThreadOriginFilter };

/**
 * Søgefeltet under Henvendelser. Valgte mærker (emne og kilde) står som
 * små chips inde i feltet. Når feltet har fokus, viser en lille menu under
 * det mærkerne, filtreret af det, man skriver, så "bet" foreslår Betaling.
 * Pil op og ned vælger, Enter bruger det valgte (eller søger på teksten),
 * Backspace i et tomt felt fjerner sidste mærke, og Escape lukker menuen.
 * Teksten sendes til listen et øjeblik efter, man er holdt op med at skrive.
 */
export function ThreadSearch({
  value,
  onChange,
}: {
  value: ThreadSearchValue;
  onChange: (value: ThreadSearchValue) => void;
}) {
  const { t } = useI18n();
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(value.q ?? '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  // Teksten følger adressen, fx når man går tilbage.
  const [lastQ, setLastQ] = useState(value.q);
  if (value.q !== lastQ) {
    setLastQ(value.q);
    setText(value.q ?? '');
  }

  // Søg, når man har holdt en pause i skrivningen.
  useEffect(() => {
    if (text.trim() === (value.q ?? '')) return;
    const timer = setTimeout(() => onChange({ ...value, q: text.trim() || undefined }), 300);
    return () => clearTimeout(timer);
  }, [text, value, onChange]);

  const label = (tag: Tag) => t(tag.key === 'topic' ? `contact.topic.${tag.value}` : `contact.origin.${tag.value}`);
  const selected: Tag[] = [
    ...(value.origin ? [{ key: 'origin', value: value.origin } as const] : []),
    ...(value.topic ? [{ key: 'topic', value: value.topic } as const] : []),
  ];

  // Mærker, der ikke er valgt, og som passer på teksten.
  const needle = text.trim().toLowerCase();
  const matches = (tag: Tag) => !needle || label(tag).toLowerCase().includes(needle);
  const groups = [
    {
      title: t('contact.filterOrigin'),
      tags: ThreadOriginFilterSchema.options
        .filter((origin) => origin !== value.origin)
        .map((origin): Tag => ({ key: 'origin', value: origin }))
        .filter(matches),
    },
    {
      title: t('contact.filterTopic'),
      tags: ContactTopicSchema.options
        .filter((topic) => topic !== value.topic)
        .map((topic): Tag => ({ key: 'topic', value: topic }))
        .filter(matches),
    },
  ].filter((group) => group.tags.length > 0);
  const flat = groups.flatMap((group) => group.tags);
  const number = /^#?(\d{1,9})$/.exec(text.trim())?.[1];

  // Et mærke, valgt ud fra det man skrev, erstatter teksten.
  const apply = (tag: Tag) => {
    const typedLabel = needle !== '' && label(tag).toLowerCase().includes(needle);
    const q = typedLabel ? undefined : value.q;
    if (typedLabel) setText('');
    onChange({ ...value, q, [tag.key]: tag.value });
    setActive(-1);
    input.current?.focus();
  };
  const remove = (tag: Tag) => {
    onChange({ ...value, [tag.key]: undefined });
    input.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      if (flat.length === 0) return;
      // -1 er feltet selv; derfra rundt gennem mærkerne.
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current) => {
        const next = current + step;
        if (next >= flat.length) return -1;
        return next < -1 ? flat.length - 1 : next;
      });
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const tag = flat[active];
      if (tag) apply(tag);
      else {
        onChange({ ...value, q: text.trim() || undefined });
        setOpen(false);
      }
    } else if (event.key === 'Escape') {
      // Et søgefelt tømmer sig selv på Escape; her lukker den kun menuen.
      event.preventDefault();
      setOpen(false);
      setActive(-1);
    } else if (event.key === 'Backspace' && text === '' && selected.length > 0) {
      remove(selected[selected.length - 1]!);
    }
  };

  return (
    <div
      className="relative min-w-0 flex-1"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <div
        className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-[var(--radius-input)] border border-[var(--sv-field-border)] bg-[var(--sv-field-bg)] px-3 py-1.5 focus-within:border-[var(--sv-field-focus)] focus-within:shadow-[inset_0_0_0_1px_var(--sv-field-focus)]"
        onClick={() => input.current?.focus()}
      >
        <SearchIcon className="sv-muted size-[18px] shrink-0" />
        {selected.map((tag) => (
          <span
            key={tag.key}
            className="inline-flex h-7 items-center gap-1 rounded-selector bg-primary/15 pl-2.5 pr-1 text-[13px] font-medium"
          >
            {label(tag)}
            <button
              type="button"
              onClick={() => remove(tag)}
              aria-label={t('contact.search.remove', { tag: label(tag) })}
              className="inline-flex size-5 items-center justify-center rounded-full hover:bg-base-300"
            >
              <CloseIcon className="size-3.5" />
            </button>
          </span>
        ))}
        <input
          ref={input}
          type="search"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          aria-label={t('contact.search.label')}
          placeholder={selected.length ? '' : t('contact.search.placeholder')}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="h-8 min-w-24 flex-1 bg-transparent text-[15px] outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {(text || selected.length > 0) && (
          <button
            type="button"
            onClick={() => {
              setText('');
              onChange({});
            }}
            aria-label={t('contact.search.clear')}
            className="sv-muted inline-flex size-7 items-center justify-center rounded-full hover:bg-base-300 hover:text-base-content"
          >
            <CloseIcon className="size-4" />
          </button>
        )}
      </div>

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label={t('contact.search.suggestions')}
          className="absolute inset-x-0 top-full z-20 mt-2 space-y-4 rounded-box border border-base-300 bg-base-200 p-4 shadow-[0_18px_40px_-16px_var(--sv-shadow)]"
        >
          {number && (
            <p className="text-[15px]">
              {t('contact.search.number', { number })}
              <kbd className="kbd kbd-sm ml-2">Enter</kbd>
            </p>
          )}
          {groups.map((group) => (
            <div key={group.title} className="space-y-2">
              <p className="sv-muted text-[12px] font-bold uppercase tracking-wider">{group.title}</p>
              <div className="flex flex-wrap gap-1.5">
                {group.tags.map((tag) => {
                  const index = flat.indexOf(tag);
                  return (
                    <button
                      key={`${tag.key}:${tag.value}`}
                      id={`${listId}-${index}`}
                      type="button"
                      role="option"
                      aria-selected={index === active}
                      // Fokus bliver i feltet, så menuen ikke lukker.
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => apply(tag)}
                      className="h-8 rounded-selector border border-base-300 px-3 text-[13px] transition-colors hover:bg-base-300 aria-selected:border-base-content aria-selected:bg-base-300"
                    >
                      {label(tag)}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {!number && groups.length === 0 && (
            <p className="sv-muted text-[15px]">{t('contact.search.noTags')}</p>
          )}
        </div>
      )}
    </div>
  );
}
