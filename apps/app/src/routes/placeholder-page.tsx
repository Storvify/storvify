import { useI18n } from '../i18n/i18n';

// Pladsholder for menupunkter, der ikke er bygget endnu.
export function PlaceholderPage({ title }: { title: Parameters<ReturnType<typeof useI18n>['t']>[0] }) {
  const { t } = useI18n();
  return (
    <section className="flex flex-col gap-2">
      <h1 className="sv-display text-[34px] leading-tight md:text-5xl">{t(title)}</h1>
      <p className="sv-muted">{t('soon')}</p>
    </section>
  );
}
