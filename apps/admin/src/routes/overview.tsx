import { useAdminMetrics } from '@storvify/api-client';
import { BarChart } from '../components/bar-chart';
import { Card } from '../components/card';
import { DataTable } from '../components/data-table';
import { Funnel } from '../components/funnel';
import { StatTile } from '../components/stat-tile';
import { OverviewSkeleton } from '../components/skeleton';
import { LoadState, PageHeader } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';

// Tallene kommer fra api'en (GET /admin/metrics): besøgende på landingen fra
// PostHog, resten fra databasen.
export function Overview() {
  const { t, locale } = useI18n();
  const metrics = useAdminMetrics();

  const number = new Intl.NumberFormat(locale);
  const format = (n: number) => number.format(Math.round(n));
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  const change = (now: number, before: number) => (before ? (now - before) / before : undefined);

  if (!metrics.data) {
    return (
      <div className="space-y-6">
        <PageHeader title={t('overview.title')} lead={t('overview.period')} />
        <LoadState pending={metrics.isPending} error={metrics.error} skeleton={<OverviewSkeleton />} />
      </div>
    );
  }

  const { visitors, signups, paying } = metrics.data;
  const signupBars = signups.weekly.map((w) => ({
    label: String(w.week),
    tooltipLabel: t('chart.signupsWeek', { week: w.week }),
    value: w.count,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title={t('overview.title')} lead={t('overview.period')} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {visitors ? (
          <StatTile
            label={t('kpi.visitors')}
            value={format(visitors.total)}
            delta={change(visitors.total, visitors.previous)}
          />
        ) : (
          <StatTile label={t('kpi.visitors')} value="–" hint={t('kpi.visitorsMissing')} />
        )}
        <StatTile label={t('kpi.signups')} value={format(signups.total)} delta={change(signups.total, signups.previous)} />
        <StatTile label={t('kpi.paying')} value={format(paying.total)} delta={change(paying.total, paying.previous)} />
        <StatTile
          label={t('kpi.conversion')}
          value={percent.format(signups.total ? paying.total / signups.total : 0)}
          hint={t('kpi.conversionHint')}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <Card title={t('chart.signups')}>
            <BarChart bars={signupBars} format={format} ariaLabel={t('chart.signups')} />
            <DataTable
              columns={[t('table.week'), t('table.count')]}
              rows={signupBars.map((b) => [b.label, format(b.value)])}
            />
          </Card>
        </div>
        <div className="xl:col-span-2">
          <Card title={t('chart.funnel')}>
            <Funnel
              format={format}
              steps={[
                { label: t('kpi.signups'), value: signups.total },
                { label: t('kpi.paying'), value: paying.total },
              ]}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
