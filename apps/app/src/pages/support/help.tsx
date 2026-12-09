import { useCases } from '@storvify/api-client';
import { SUPPORT_EMAIL } from '@storvify/shared';
import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { ChevronRightIcon, MailIcon, MessageIcon, ShieldIcon, TypeIcon } from '../../components/icons';
import { legalPageUrl } from '../../components/ui/legal-modal';
import { useI18n } from '../../i18n/i18n';
import { CaseMeta } from '../../components/support/case-meta';
import { casePath } from '../../lib/paths';

// Hjælp: genveje med ikoner øverst, kundens sager, korte svar på det, folk
// spørger om, og links til privatliv og vilkår på landingen. Kontakt og feedback er hver sin
// formular (/contact og /feedback).

const faq = ['record', 'microphone', 'saved', 'gift'] as const;

export function Help() {
  const { locale, t } = useI18n();
  const { hash } = useLocation();

  // Routeren scroller ikke til #anker. Peger linket på ét spørgsmål
  // (#faq-gift fra kontaktsiden), foldes det også ud.
  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target instanceof HTMLDetailsElement) target.open = true;
    target?.scrollIntoView();
  }, [hash]);

  const shortcuts = [
    { icon: TypeIcon, label: t('help.textSize'), to: '/settings/display' },
    { icon: MailIcon, label: t('help.write'), to: '/contact' },
    { icon: MessageIcon, label: t('help.feedback'), to: '/feedback' },
    { icon: ShieldIcon, label: t('help.legalTitle'), to: '#legal' },
  ];

  return (
    <div className="flex flex-col gap-10 md:gap-14">
      <section className="flex flex-col gap-2">
        <h1 className="sv-display text-[34px] leading-tight md:text-5xl">{t('nav.help')}</h1>
        <p className="sv-muted text-[17px]">{t('help.lead')}</p>
      </section>

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {shortcuts.map(({ icon: Icon, label, to }) => (
          <li key={label}>
            <Link
              to={to}
              className="flex h-full flex-col items-center gap-3 rounded-[20px] border border-base-300 px-3 py-6 text-center transition-colors hover:bg-base-200 md:rounded-box"
            >
              <span className="flex size-12 items-center justify-center rounded-full bg-base-200">
                <Icon className="size-6 text-primary" />
              </span>
              <span className="text-[17px] font-bold leading-snug">{label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <Cases />

      <section id="faq" aria-labelledby="faq-title" className="flex scroll-mt-24 flex-col">
        <h2 id="faq-title" className="text-2xl font-bold leading-tight">
          {t('help.faqTitle')}
        </h2>
        <div className="mt-4">
          {faq.map((key) => (
            <details
              key={key}
              id={`faq-${key}`}
              className="collapse collapse-arrow scroll-mt-24 rounded-none border-t border-base-300 last:border-b"
            >
              <summary className="collapse-title px-0 text-[17px] font-bold">{t(`help.faq.${key}.q`)}</summary>
              <div className="collapse-content flex flex-col items-start gap-3 px-0">
                <p className="sv-muted text-[17px] leading-relaxed">{t(`help.faq.${key}.a`)}</p>
                {key === 'gift' && (
                  <Link to="/gifts/redeem" className="link text-[17px] font-bold">
                    {t('help.faq.gift.link')}
                  </Link>
                )}
              </div>
            </details>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="contact-title"
        className="flex flex-col gap-4 rounded-[20px] bg-base-200 px-5 py-7 md:flex-row md:items-center md:rounded-box md:px-8"
      >
        <div className="flex flex-1 flex-col gap-1">
          <h2 id="contact-title" className="text-2xl font-bold leading-tight">
            {t('help.contactTitle')}
          </h2>
          <p className="sv-muted text-[17px]">{t('help.contactText', { email: SUPPORT_EMAIL })}</p>
        </div>
        <Link to="/contact" className="btn btn-primary btn-lg shrink-0 font-bold">
          {t('help.write')}
        </Link>
      </section>

      <section id="legal" aria-labelledby="legal-title-help" className="flex scroll-mt-24 flex-col">
        <h2 id="legal-title-help" className="text-2xl font-bold leading-tight">
          {t('help.legalTitle')}
        </h2>
        <div className="mt-4">
          {(['privacy', 'terms'] as const).map((doc) => (
            <a
              key={doc}
              href={legalPageUrl(locale, doc)}
              className="flex w-full items-center gap-3 border-t border-base-300 py-[18px] last:border-b"
            >
              <span className="flex-1 text-[17px] font-bold">{t(`auth.${doc}`)}</span>
              <ChevronRightIcon className="size-5 sv-muted" />
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}

/** Kundens sager, nyeste først. Vises kun, når der er nogen. */
function Cases() {
  const { t } = useI18n();
  const { data: cases } = useCases();
  if (!cases?.length) return null;
  return (
    <section aria-labelledby="cases-title" className="flex flex-col">
      <h2 id="cases-title" className="text-2xl font-bold leading-tight">
        {t('help.casesTitle')}
      </h2>
      <ul className="mt-4">
        {cases.map((item) => (
          <li key={item.number} className="border-t border-base-300 last:border-b">
            <Link to={casePath(item.number)} className="flex items-center gap-3 py-[18px]">
              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="flex items-center gap-2 text-[17px] font-bold">
                  {item.unread && (
                    <span className="size-2.5 shrink-0 rounded-full bg-primary">
                      <span className="sr-only">{t('cases.newReply')}</span>
                    </span>
                  )}
                  <span className="truncate">{item.subject}</span>
                </span>
                <span className="sv-muted text-15">
                  <CaseMeta item={item} date="last" />
                </span>
              </span>
              <ChevronRightIcon className="size-5 shrink-0 sv-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
