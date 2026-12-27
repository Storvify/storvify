import type { Locale } from '@storvify/shared';
import { GlobeIcon, HomeIcon, LockIcon, MicIcon, PenIcon, ShieldIcon } from '@/components/icons';
import type { content } from '@/lib/content';
import { container, h2 } from '@/lib/layout';

// Samme rækkefølge som trust.items.
const icons = [ShieldIcon, MicIcon, PenIcon, LockIcon, GlobeIcon, HomeIcon];

// Løfterne om historien og stemmen, på forsiden og "Sådan virker det".
export function Trust({ t }: { t: (typeof content)[Locale]['trust'] }) {
  return (
    <section id="trust" className="bg-base-200">
      <div className={`${container} flex flex-col gap-10 py-20 sm:gap-14 sm:py-28`}>
        <h2 className={h2}>{t.heading}</h2>
        <ul className="grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {t.items.map((item, i) => {
            const Icon = icons[i]!;
            return (
              <li key={item.title} className="flex items-start gap-4">
                <Icon className="size-7 flex-none" />
                <div className="flex flex-col gap-1">
                  <h3 className="text-xl font-bold">{item.title}</h3>
                  <p className="sv-muted">{item.body}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
