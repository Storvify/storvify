'use client';

import {
  CreatePublicContactSchema,
  EMAIL_MAX,
  PERSON_NAME_MAX,
  SUPPORT_MESSAGE_MAX,
  type CreatePublicContact,
  type Locale,
} from '@storvify/shared';
import { useRef, useState, type FormEvent } from 'react';
import type { content } from '@/lib/content';

type Field = 'name' | 'email' | 'message';
const fields: Field[] = ['name', 'email', 'message'];
// Tydeligere kant end .sv-field, fordi felterne her er hele siden.
const fieldClass = 'sv-field border-base-content/50';

// Kontaktformularen uden login. Beskeden bliver en sag i admin (POST
// /contact/public), og vi svarer på mail. Feltet "website" er skjult for
// mennesker; en robot, der udfylder det, får intet sendt.
export function ContactForm({
  locale,
  apiUrl,
  text,
}: {
  locale: Locale;
  apiUrl: string;
  text: (typeof content)['da']['contactPage']['form'];
}) {
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = CreatePublicContactSchema.safeParse({ ...values, locale });
    setFailed(null);
    if (!parsed.success) {
      const invalid = new Set(parsed.error.issues.map((issue) => issue.path[0]));
      const next: Partial<Record<Field, string>> = {};
      for (const field of fields) {
        if (!invalid.has(field)) continue;
        next[field] = field === 'email' && String(values.email).trim() ? text.emailInvalid : text.required;
      }
      setErrors(next);
      const first = fields.find((field) => next[field]);
      if (first) form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const response = await fetch(`${apiUrl}/contact/public`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(parsed.data satisfies CreatePublicContact),
      });
      if (response.ok) setSentTo(parsed.data.email);
      else setFailed(response.status === 429 ? text.tooMany : text.error);
    } catch {
      setFailed(text.error);
    } finally {
      setPending(false);
    }
  };

  if (sentTo) {
    return (
      <div role="status">
        <h2 className="text-[clamp(24px,3vw,30px)] leading-tight font-bold tracking-[-0.01em]">
          {text.sentTitle}
        </h2>
        <p className="sv-muted mt-3 break-words">{text.sentText.replace('{email}', () => sentTo)}</p>
      </div>
    );
  }

  const control = (field: Field) => ({
    id: `contact-${field}`,
    name: field,
    'aria-invalid': errors[field] ? (true as const) : undefined,
    'aria-describedby':
      [field === 'email' && 'contact-email-hint', errors[field] && `contact-${field}-error`]
        .filter(Boolean)
        .join(' ') || undefined,
  });
  const label = (field: Field) => (
    <label htmlFor={`contact-${field}`} className="text-base leading-snug font-bold">
      {text[field]}
    </label>
  );
  const error = (field: Field) =>
    errors[field] && (
      <span id={`contact-${field}-error`} className="text-base font-medium text-error">
        {errors[field]}
      </span>
    );

  return (
    <form ref={form} onSubmit={submit} noValidate className="flex flex-col gap-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          {label('name')}
          <input
            {...control('name')}
            type="text"
            autoComplete="name"
            maxLength={PERSON_NAME_MAX}
            className={fieldClass}
          />
          {error('name')}
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          {label('email')}
          <input
            {...control('email')}
            type="email"
            autoComplete="email"
            maxLength={EMAIL_MAX}
            className={fieldClass}
          />
          <span id="contact-email-hint" className="sv-muted text-base leading-snug">
            {text.emailHint}
          </span>
          {error('email')}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        {label('message')}
        <textarea
          {...control('message')}
          maxLength={SUPPORT_MESSAGE_MAX}
          className={`${fieldClass} h-52 resize-y py-3 leading-relaxed`}
        />
        {error('message')}
      </div>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {failed && (
        <p role="alert" className="text-base font-medium text-error">
          {failed}
        </p>
      )}
      <button
        type="submit"
        // Ikke disabled: daisyUI gør en disabled knap grå. Et ekstra tryk gør ingenting.
        aria-busy={pending}
        className="btn btn-primary btn-lg self-start px-8 font-bold max-sm:w-full"
      >
        {pending && <span className="loading loading-spinner loading-sm" />}
        {text.submit}
      </button>
    </form>
  );
}
