import { BarChart } from '../components/bar-chart';
import { Card } from '../components/card';
import { DataTable } from '../components/data-table';
import { Funnel } from '../components/funnel';
import { LineChart } from '../components/line-chart';
import { StatTile } from '../components/stat-tile';
import { useI18n } from '../i18n/i18n';
import { useMetrics } from '../lib/metrics';

export function Overview() {
  const { t, locale } = useI18n();
  const metrics = useMetrics();

  const number = new Intl.NumberFormat(locale);
  const format = (n: number) => number.format(Math.round(n));
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
  const change = (now: number, before: number) => (before ? (now - before) / before : undefined);
  const conversion = metrics.visitors.total ? metrics.paying.total / metrics.visitors.total : 0;

  const visitorPoints = metrics.visitors.daily.map((d) => ({
    label: day.format(new Date(d.date)),
    value: d.count,
  }));
  const signupBars = metrics.signups.weekly.map((w) => ({
    label: String(w.week),
    tooltipLabel: t('chart.signupsWeek', { week: w.week }),
    value: w.count,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t('overview.title')}</h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">{t('overview.period')}</p>
        </div>
      </div>

      {metrics.sample && (
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-2xl bg-white px-4 py-3 text-sm ring-1 ring-stone-900/5 dark:bg-stone-900 dark:ring-white/10">
          <span className="inline-flex items-center gap-2 font-medium text-stone-900 dark:text-stone-100">
            <span aria-hidden className="size-2 rounded-full bg-amber-500 dark:bg-amber-400" />
            {t('sample.badge')}
          </span>
          <p className="min-w-0 basis-full text-stone-500 sm:flex-1 sm:basis-0 dark:text-stone-400">
            {t('sample.note')}
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label={t('kpi.visitors')}
          value={format(metrics.visitors.total)}
          delta={change(metrics.visitors.total, metrics.visitors.previous)}
        />
        <StatTile
          label={t('kpi.signups')}
          value={format(metrics.signups.total)}
          delta={change(metrics.signups.total, metrics.signups.previous)}
        />
        <StatTile
          label={t('kpi.paying')}
          value={format(metrics.paying.total)}
          delta={change(metrics.paying.total, metrics.paying.previous)}
        />
        <StatTile
          label={t('kpi.conversion')}
          value={new Intl.NumberFormat(locale, {
            style: 'percent',
            maximumFractionDigits: 1,
          }).format(conversion)}
          hint={t('kpi.conversionHint')}
        />
      </div>

      <Card title={t('chart.visitors')}>
        <LineChart points={visitorPoints} format={format} ariaLabel={t('chart.visitors')} />
        <DataTable
          columns={[t('table.date'), t('table.count')]}
          rows={visitorPoints.map((p) => [p.label, format(p.value)])}
        />
      </Card>

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <Card title={t('chart.signups')}>
            <BarChart bars={signupBars} format={format} ariaLabel={t('chart.signups')} />
            <DataTable
              columns={[t('table.week'), t('table.count')]}
              rows={signupBars.map((b) => [b.label, format(b.value)])}
            />
          </Card>
        </div>
        <div className="lg:col-span-2">
          <Card title={t('chart.funnel')}>
            <Funnel
              format={format}
              steps={[
                { label: t('kpi.visitors'), value: metrics.visitors.total },
                { label: t('kpi.signups'), value: metrics.signups.total },
                { label: t('kpi.paying'), value: metrics.paying.total },
              ]}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
