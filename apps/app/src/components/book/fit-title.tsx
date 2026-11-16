import { useLayoutEffect, useRef } from 'react';

// Den mindste skrift: halvdelen af den, className giver, men ikke under
// MIN_PX, så titlen kan læses. Derunder brydes ordet i stedet.
const MIN_SCALE = 0.5;
const MIN_PX = 12;

/**
 * Bogens titel med stor skrift, fx på et tegnet omslag. Er et ord for langt
 * til bredden, gøres skriften mindre, til det passer, så titlen aldrig går
 * ud over omslagets padding eller siden. Er ordet stadig for langt ved den
 * mindste skrift, brydes det.
 */
export function FitTitle({
  title,
  className,
  as: Tag = 'span',
}: {
  title: string;
  className: string;
  as?: 'span' | 'h1';
}) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      // Forfra fra den størrelse, className giver (den kan skifte med skærmen).
      el.style.fontSize = '';
      el.style.overflowWrap = '';
      let size = parseFloat(getComputedStyle(el).fontSize);
      const min = Math.max(size * MIN_SCALE, Math.min(size, MIN_PX));
      while (el.scrollWidth > el.clientWidth && size > min) {
        size -= 1;
        el.style.fontSize = `${size}px`;
      }
      if (el.scrollWidth > el.clientWidth) el.style.overflowWrap = 'anywhere';
    };
    fit();
    // Skriften kan komme efter første tegning, og bredden skifter med skærmen.
    void document.fonts.ready.then(fit);
    // Kun når bredden skifter: højden skifter, når fit ændrer skriften.
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fit();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [title]);

  return (
    <Tag ref={ref as never} className={`min-w-0 max-w-full overflow-hidden ${className}`}>
      {title}
    </Tag>
  );
}
