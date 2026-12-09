// Beløb og datoer som tekst, og kroner fra et felt til øre.

/** Beløb i mindste enhed (øre), fx "499,00 kr.". */
export function formatMoney(amount: number, currency: string, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(amount / 100);
}

export function formatDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(iso));
}

// Kroner som tekst til øre. "249", "249,5" og "249.50" er gyldige.
export const toOre = (kroner: string) => Math.round(Number(kroner.trim().replace(',', '.')) * 100);
