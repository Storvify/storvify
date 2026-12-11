import type { ReactNode } from 'react';
import { useI18n } from '../i18n/i18n';
import { paths } from '../lib/paths';
import { TabHeader } from './tab-header';

/** Toppen af Statistik: bøger og køb, og vores opslags resultater (Resultater). */
export function StatsHeader({ action }: { action?: ReactNode }) {
  const { t } = useI18n();
  return (
    <TabHeader
      title={t('analytics.title')}
      label={t('analytics.tabs')}
      action={action}
      tabs={[
        { to: paths.analytics, title: 'analytics.tab.books', lead: 'analytics.lead' },
        { to: paths.analyticsPosts, title: 'analytics.tab.posts', lead: 'results.lead' },
      ]}
    />
  );
}
