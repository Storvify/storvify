import { GiftCodeSchema } from '@storvify/shared';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { giftRedeemPath } from './paths';

// Feltet til gavekoden. Koden læses uanset store og små bogstaver, mellemrum
// og bindestreger; en gyldig kode sender videre til gavens side (/gift/:code).
export function useGiftCode(inputId: string) {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [invalid, setInvalid] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = GiftCodeSchema.safeParse(code);
    if (!parsed.success) {
      setInvalid(true);
      document.getElementById(inputId)?.focus();
      return;
    }
    navigate(giftRedeemPath(parsed.data));
  };

  return {
    invalid,
    submit,
    inputProps: {
      id: inputId,
      type: 'text',
      value: code,
      onChange: (event: ChangeEvent<HTMLInputElement>) => {
        setCode(event.target.value);
        setInvalid(false);
      },
      autoCapitalize: 'characters',
      autoComplete: 'off',
      spellCheck: false,
      maxLength: 24,
      'aria-invalid': invalid || undefined,
    } as const,
  };
}
