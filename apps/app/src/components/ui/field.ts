// Formularfelternes klasser, som i designet: felter, deres mærker og valg.

/** Pille til et valg (radio eller checkbox), som i designet. */
export const choiceClass =
  'group relative flex min-h-11 cursor-pointer items-center gap-1.5 rounded-field border border-base-content/50 px-[18px] text-base font-medium has-checked:border-primary has-checked:bg-primary has-checked:font-bold has-checked:text-primary-content has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary';

// Som login-felterne (daisyUI's .input med index.css' regler): tynd kant,
// radius-input, og fokus er én mørk streg uden ring udenom. Bruges også på
// textarea, så den er ikke selv en .input.
export const fieldClass =
  'w-full rounded-(--radius-input) border border-base-content/20 bg-base-100 px-3 text-17 focus:border-base-content focus:shadow-[inset_0_0_0_1px_var(--color-base-content)] focus:outline-none aria-invalid:border-error';

export const labelClass = 'text-base font-bold leading-snug';
