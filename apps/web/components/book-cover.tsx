import { LogoS } from '@/components/wordmark';

// Den indbundne bog set forfra: ryg, sideskår, bogmærkebånd og S'et som
// forlagsmærke. Alle mål er i em, så className styrer størrelsen med
// skriftstørrelsen. Pynt; titlen står også i teksten omkring den.
// Med pages får sideskåret én streg pr. side, så en længere bog er tykkere.
export function BookCover({
  title,
  pages,
  className = '',
}: {
  title: string;
  pages?: number;
  className?: string;
}) {
  return (
    <div aria-hidden="true" className={`relative h-[20em] w-[14.75em] ${className}`}>
      {/* Bogmærkebåndet hænger ud under siderne. */}
      <span className="absolute right-[2.4em] -bottom-[1.7em] h-[3em] w-[0.85em] bg-accent [clip-path:polygon(0_0,100%_0,100%_100%,50%_78%,0_100%)]" />
      {/* Sideskår: papirets kant stikker ud til højre og forneden. */}
      <span className="absolute inset-0 translate-x-[0.45em] translate-y-[0.4em] rounded-[0.4em_0.8em_0.8em_0.4em] bg-[#fffdf9] shadow-[0_2.2em_3.4em_-1.6em_rgba(69,6,42,0.5)]" />
      <span className="absolute inset-0 translate-x-[0.22em] translate-y-[0.2em] rounded-[0.4em_0.9em_0.9em_0.4em] bg-base-300" />
      {Array.from({ length: pages ?? 0 }, (_, i) => pages! - i).map((page) => (
        <span
          key={page}
          className="absolute inset-0 rounded-[0.4em_0.9em_0.9em_0.4em] border-r border-b border-[#cdb793] bg-[#fffdf9]"
          style={{ transform: `translate(${page * 0.075}em, ${page * 0.06}em)` }}
        />
      ))}
      <div className="absolute inset-0 overflow-hidden rounded-[0.45em_1em_1em_0.45em] bg-linear-to-br from-[#d8434f] via-[#8f1845] to-primary text-primary-content">
        {/* Ryggen og falsen langs den. */}
        <span className="absolute inset-y-0 left-0 w-[1.3em] bg-black/20" />
        <span className="absolute inset-y-0 left-[1.3em] w-px bg-white/25" />
        <span className="absolute top-[1.35em] right-[0.8em] left-[1.5em] font-display text-[1.95em] leading-[1.1] font-bold tracking-[-0.02em] text-balance">
          {title}
        </span>
        <LogoS
          className="absolute right-[1.6em] bottom-[1.5em] h-[1.7em] w-auto"
          stroke="var(--color-primary-content)"
          strokeWidth={11}
        />
      </div>
    </div>
  );
}
