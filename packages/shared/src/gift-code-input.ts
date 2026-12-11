import { formatGiftCode, GIFT_CODE_LENGTH } from './gift';

const clean = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '');

/**
 * Feltet til gavekoden, mens der skrives: bindestregen kommer af sig selv, så
 * snart en gruppe på fire er fuld (ABCD-), og markøren bliver, hvor man skrev.
 * Bindestregerne kan ikke slettes alene: sletter man en, går tegnet ved siden
 * af med. `forward` er Delete-tasten, ellers regnes en sletning som tilbage.
 * Bruges i appen og i landingens indløs-modal.
 */
export function typeGiftCode(
  previous: string,
  next: string,
  caret: number,
  forward = false,
): { value: string; caret: number } {
  let chars = clean(next);
  let before = clean(next.slice(0, caret)).length;
  const typing = next.length > previous.length;

  // Kun en bindestreg forsvandt: slet tegnet ved siden af i stedet.
  if (next.length < previous.length && chars === clean(previous)) {
    if (forward) chars = chars.slice(0, before) + chars.slice(before + 1);
    else if (before > 0) {
      chars = chars.slice(0, before - 1) + chars.slice(before);
      before -= 1;
    }
  }

  chars = chars.slice(0, GIFT_CODE_LENGTH);
  before = Math.min(before, chars.length);

  // Står man for enden af en fuld gruppe, kommer bindestregen med det samme.
  const value =
    typing && before === chars.length && chars.length < GIFT_CODE_LENGTH
      ? formatGiftCode(`${chars}X`).slice(0, -1)
      : formatGiftCode(chars);
  let at = formatGiftCode(chars.slice(0, before)).length;
  if (typing && value[at] === '-') at += 1;
  return { value, caret: at };
}
