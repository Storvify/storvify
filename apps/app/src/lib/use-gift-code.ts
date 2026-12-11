import { GiftCodeSchema, typeGiftCode } from '@storvify/shared';
import { useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { giftRedeemPath } from './paths';

// Feltet til gavekoden. Koden læses uanset store og små bogstaver, mellemrum
// og bindestreger; en gyldig kode sender videre til gavens side (/gift/:code),
// eller til onCode, hvis den er givet (login husker koden i stedet).
// Mens der skrives, sættes bindestregerne selv (typeGiftCode i @storvify/shared).
export function useGiftCode(inputId: string, onCode?: (code: string) => void) {
  const navigate = useNavigate();
  const ref = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState({ value: '', caret: 0 });
  const code = typed.value;
  const [invalid, setInvalid] = useState(false);

  // Markøren bliver, hvor man skrev, selvom bindestregerne flytter teksten.
  useLayoutEffect(() => {
    const input = ref.current;
    if (input && document.activeElement === input) input.setSelectionRange(typed.caret, typed.caret);
  }, [typed]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = GiftCodeSchema.safeParse(code);
    if (!parsed.success) {
      setInvalid(true);
      document.getElementById(inputId)?.focus();
      return;
    }
    if (onCode) onCode(parsed.data);
    else navigate(giftRedeemPath(parsed.data));
  };

  return {
    invalid,
    submit,
    inputProps: {
      ref,
      id: inputId,
      type: 'text',
      value: code,
      onChange: (event: ChangeEvent<HTMLInputElement>) => {
        const input = event.target;
        const forward = (event.nativeEvent as InputEvent).inputType === 'deleteContentForward';
        setTyped(typeGiftCode(code, input.value, input.selectionStart ?? input.value.length, forward));
        setInvalid(false);
      },
      autoCapitalize: 'characters',
      autoComplete: 'off',
      spellCheck: false,
      'aria-invalid': invalid || undefined,
    } as const,
  };
}
