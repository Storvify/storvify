import { t } from '../i18n/i18n';

// Pladsholder for menupunkter, der ikke er bygget endnu.
export function PlaceholderPage({ title }: { title: Parameters<typeof t>[0] }) {
  return (
    <section className="flex flex-col gap-2">
      <h1 className="sv-display text-[34px] leading-tight md:text-5xl">{t(title)}</h1>
      <p className="sv-muted">{t('soon')}</p>
    </section>
  );
}
