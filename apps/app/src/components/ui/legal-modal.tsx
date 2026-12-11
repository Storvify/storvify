import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useI18n } from '../../i18n/i18n';
import {
  legal,
  legalSlugs,
  onPageHost,
  storyConsent,
  type LegalDoc,
  type LegalSection,
  type Locale,
} from '@storvify/shared';
import { ENV } from 'varlock/env';
import { XIcon } from '../icons';
import { SheetHandle, useDragToClose } from './drag-to-close';

// Siden på landingen med samme tekst, på brugerens sprog.
export function legalPageUrl(locale: Locale, doc: LegalDoc) {
  const landing = onPageHost(locale === 'en' ? ENV.WEB_URL_EN : ENV.WEB_URL_DA);
  return `${landing}/${legalSlugs[locale][doc]}`;
}

// Privatliv eller vilkår oven på login og opret konto. På smalle skærme
// fylder den hele skærmen; ellers dækker et lag i base-300 hele siden, også billedet. Lukkes med krydset, Escape eller et klik
// udenfor, og fokus går tilbage til knappen, der åbnede den. "Se hele siden"
// åbner landingens side i en ny fane, så man ikke mister det, man var i gang med.
// Med section åbner den rullet ned til det afsnit, fx fortrydelsesretten.
// Samtykket til fortællingen (velkomsten) har ingen side på landingen, så
// her er der kun "Færdig".
export function LegalModal({
  doc,
  section,
  onClose,
}: {
  doc: LegalDoc | 'storyConsent';
  section?: LegalSection;
  onClose: () => void;
}) {
  const { locale, t } = useI18n();
  const closeRef = useRef<HTMLButtonElement>(null);
  // På mobil fylder modalen skærmen; træk toppen langt ned for at lukke.
  const drag = useDragToClose(onClose);
  const content = doc === 'storyConsent' ? storyConsent[locale] : legal[locale][doc];
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    sectionRef.current?.scrollIntoView({ block: 'start' });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      opener?.focus();
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sv-overlay sm:items-center sm:p-6"
      onClick={onClose}
    >
      <motion.div
        {...drag.sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-title"
        className="flex h-dvh w-full flex-col bg-base-100 sm:h-auto sm:max-h-[85dvh] sm:max-w-2xl sm:rounded-box sm:border sm:border-base-300 sm:shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div {...drag.handle} className="flex justify-center pt-3 sm:hidden">
          <SheetHandle />
        </div>
        <header {...drag.handle} className="flex items-start justify-between gap-4 border-b border-base-300 px-6 pt-3 pb-4 sm:px-8 sm:pt-6">
          <div>
            <h2 id="legal-title" className="sv-display text-3xl">
              {content.title}
            </h2>
            <p className="mt-1 text-sm sv-muted">{content.updated}</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="btn btn-circle btn-ghost -mt-1 -mr-2 shrink-0"
            aria-label={t('legal.close')}
            onClick={onClose}
          >
            <XIcon strokeWidth={2} className="size-5" />
          </button>
        </header>

        <div className="sv-scroll overflow-y-auto px-6 py-6 sm:px-8">
          {content.sections.map((part) => (
            <section
              key={part.heading}
              ref={part.id && part.id === section ? sectionRef : undefined}
              className="mb-6 last:mb-0"
            >
              <h3 className="text-lg font-bold">{part.heading}</h3>
              {part.body.map((paragraph) => (
                <p key={paragraph} className="mt-2 leading-relaxed sv-muted">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-base-300 px-6 py-4 sm:flex-row sm:px-8">
          {doc !== 'storyConsent' && (
            <a
              href={legalPageUrl(locale, doc)}
              target="_blank"
              rel="noopener"
              className="btn btn-ghost sm:flex-1"
            >
              {t('legal.fullPage')}
            </a>
          )}
          <button type="button" className="btn btn-primary sm:flex-1" onClick={onClose}>
            {t('legal.done')}
          </button>
        </footer>
      </motion.div>
    </div>
  );
}
