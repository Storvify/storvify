// Hermes mangler Intl.RelativeTimeFormat, som @storvify/shared bruger til
// "i går" og "for 5 minutter siden". Her står kun det, appen bruger: dansk og
// engelsk, minutter, timer og dage, bagud i tid og med numeric: 'auto'.
type Unit = 'minute' | 'hour' | 'day';

const words = {
  da: {
    now: { minute: 'dette minut', hour: 'denne time', day: 'i dag' },
    days: { 1: 'i går', 2: 'i forgårs' } as Record<number, string>,
    units: { minute: ['minut', 'minutter'], hour: ['time', 'timer'], day: ['dag', 'dage'] },
    ago: (text: string) => `for ${text} siden`,
  },
  en: {
    now: { minute: 'this minute', hour: 'this hour', day: 'today' },
    days: { 1: 'yesterday' } as Record<number, string>,
    units: { minute: ['minute', 'minutes'], hour: ['hour', 'hours'], day: ['day', 'days'] },
    ago: (text: string) => `${text} ago`,
  },
};

export class RelativeTimeFormat {
  private readonly words;

  constructor(locale: string) {
    this.words = locale.startsWith('da') ? words.da : words.en;
  }

  format(value: number, unit: Unit): string {
    const { now, days, units, ago } = this.words;
    const count = Math.abs(value);
    if (count === 0) return now[unit];
    if (unit === 'day' && days[count]) return days[count];
    return ago(`${count} ${units[unit][count === 1 ? 0 : 1]}`);
  }
}

if (!('RelativeTimeFormat' in Intl)) Object.assign(Intl, { RelativeTimeFormat });
