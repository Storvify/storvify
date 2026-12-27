import { BASE_PAGES, type BookCoverColor, type LegalDoc } from '@storvify/shared';
import { useState } from 'react';
import { useI18n } from '../../i18n/i18n';
import { LegalModal } from '../ui/legal-modal';
import { Spaced } from '../ui/spaced';

/**
 * Oversigten ved betalingen: bogen, prisens linjer og det, der skal betales.
 * Alle beløb er i øre. covered er det, et gavekort trækker fra.
 */
export function BuySummary({
  title,
  cover,
  pages,
  base,
  covered = 0,
  due,
  money,
  className,
}: {
  title: string;
  cover: BookCoverColor;
  pages: number;
  base: number;
  covered?: number;
  due: number;
  money: (amount: number) => string;
  className: string;
}) {
  const { t } = useI18n();
  const total = due + covered;
  const lines = [
    { label: t('buy.base', { pages: BASE_PAGES }), amount: money(base) },
    ...(pages > BASE_PAGES
      ? [{ label: t('buy.extra', { pages: pages - BASE_PAGES }), amount: money(total - base) }]
      : []),
    ...(covered > 0 ? [{ label: t('buy.gift'), amount: `−${money(covered)}`, credit: true }] : []),
  ];

  return (
    <aside className={`${className} flex flex-col gap-6 rounded-3xl border border-base-300 bg-base-200 p-6 sm:p-8`}>
      <div className="flex items-center gap-4">
        <div
          aria-hidden
          className={`flex h-[100px] w-[72px] shrink-0 flex-col justify-end rounded-[3px_8px_8px_3px] border-l-[5px] sv-cover-${cover} p-2`}
        >
          <span className="flex gap-1">
            <span className="size-1 rounded-full bg-(--sv-dot-1)" />
            <span className="size-1 rounded-full bg-(--sv-dot-2)" />
          </span>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="truncate text-xl font-bold">{title}</span>
          <Spaced className="text-[15px] sv-muted">
            {t('buy.pages', { pages })}
            {t('buy.withAudio')}
          </Spaced>
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t border-base-300 pt-5">
        {lines.map((line) => (
          <div key={line.label} className="flex items-baseline justify-between gap-3 text-base">
            <span>{line.label}</span>
            <span className={'credit' in line ? 'font-bold text-success' : 'font-medium'}>
              {line.amount}
            </span>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-1.5 border-t border-base-300 pt-5">
        <div className="flex items-baseline justify-between">
          <span className="text-lg font-bold">{t('buy.due')}</span>
          <span className="text-[26px] font-bold">{money(due)}</span>
        </div>
        {/* Prisen er inkl. 25 % moms, så momsen er en femtedel af beløbet. */}
        <span className="text-sm sv-muted">
          {due > 0 ? t('buy.vatAmount', { vat: money(Math.round(due / 5)) }) : t('buy.vat')}
        </span>
      </div>
      <TermsNote />
    </aside>
  );
}

// Vilkårene står i oversigten. Fortrydelsesretten står i teksten over betalingen.
function TermsNote() {
  const { t } = useI18n();
  const [doc, setDoc] = useState<LegalDoc | null>(null);
  return (
    <>
      <p className="border-t border-base-300 pt-5 text-sm text-pretty sv-muted">
        {t('buy.termsBefore')}{' '}
        <button type="button" className="link" onClick={() => setDoc('terms')}>
          {t('buy.termsLink')}
        </button>
        {t('buy.termsAfter')}
      </p>
      {doc && <LegalModal doc={doc} onClose={() => setDoc(null)} />}
    </>
  );
}
