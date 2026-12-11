// Dage og uger i browserens tid (vi sidder i Danmark).

const pad = (n: number) => String(n).padStart(2, '0');

/** Dagen som "YYYY-MM-DD". */
export function localDay(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Mandagen i den uge, datoen ligger i, ved midnat lokal tid. */
export function mondayOf(date: Date): Date {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

/** ISO-ugenummer. */
export function weekNumber(monday: Date): number {
  const thursday = new Date(monday);
  thursday.setDate(monday.getDate() + 3);
  const firstThursday = new Date(thursday.getFullYear(), 0, 4);
  return (
    1 +
    Math.round(
      (thursday.getTime() - mondayOf(firstThursday).getTime() - 3 * 86_400_000) / (7 * 86_400_000),
    )
  );
}
