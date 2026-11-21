import { useAdminAnalytics } from '@storvify/api-client';
import { BookTemplateIdSchema, type WeeklyCount } from '@storvify/shared';
import { BarChart } from '../components/bar-chart';
import { BarList } from '../components/bar-list';
import { Card } from '../components/card';
import { DataTable } from '../components/data-table';
import { Donut } from '../components/donut';
import { Funnel } from '../components/funnel';
import { OverviewSkeleton } from '../components/skeleton';
import { StatTile } from '../components/stat-tile';
import { LoadState, PageHeader } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';

// Bøger, køb og gaver fra databasen via api'en (GET /admin/metrics/analytics).
// Alle brugere tæller med, også dem uden analyse-samtykke.
export function Analytics() {
  const { t, locale } = useI18n();
  const analytics = useAdminAnalytics();

  const number = new Intl.NumberFormat(locale);
  const format = (n: number) => number.format(Math.round(n));
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'DKK', maximumFractionDigits: 0 });
  const change = (now: number, before: number) => (before ? (now - before) / before : undefined);
  const header = <PageHeader title={t('analytics.title')} lead={t('analytics.lead')} />;

  if (!analytics.data) {
    return (
      <div className="space-y-6">
        {header}
        <LoadState pending={analytics.isPending} error={analytics.error} skeleton={<OverviewSkeleton />} />
      </div>
    );
  }

  const { books, paidBooks, revenue, giftCards, purchases, stages, templates, purchase, gifts, daysToPurchase } =
    analytics.data;
  const weekBars = (weekly: WeeklyCount[]) =>
    weekly.map((w) => ({ label: String(w.week), tooltipLabel: t('analytics.week', { week: w.week }), value: w.count }));
  const bookBars = weekBars(books.weekly);
  const purchaseBars = weekBars(purchases);
  // books.template er tekst, så en ukendt bogtype vises med sit id.
  const templateName = (id: string) => {
    const known = BookTemplateIdSchema.safeParse(id);
    return known.success ? t(`template.${known.data}`) : id;
  };
  // Alle bogtyper vises, også dem uden bøger endnu. Ukendte typer fra
  // databasen kommer bagefter.
  const templateRows = [
    ...BookTemplateIdSchema.options.map(
      (id) => templates.find((row) => row.template === id) ?? { template: id, started: 0, paid: 0 },
    ),
    ...templates.filter((row) => !BookTemplateIdSchema.safeParse(row.template).success),
  ];

  return (
    <div className="space-y-6">
      {header}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label={t('analytics.started')} value={format(books.total)} delta={change(books.total, books.previous)} />
        <StatTile
          label={t('analytics.paidBooks')}
          value={format(paidBooks.total)}
          delta={change(paidBooks.total, paidBooks.previous)}
        />
        <StatTile
          label={t('analytics.revenue')}
          value={money.format(revenue.total / 100)}
          delta={change(revenue.total, revenue.previous)}
        />
        <StatTile
          label={t('analytics.giftCards')}
          value={format(giftCards.total)}
          delta={change(giftCards.total, giftCards.previous)}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title={t('analytics.booksWeekly')}>
          <BarChart bars={bookBars} format={format} ariaLabel={t('analytics.booksWeekly')} />
          <DataTable columns={[t('table.week'), t('table.count')]} rows={bookBars.map((b) => [b.label, format(b.value)])} />
        </Card>
        <Card title={t('analytics.purchasesWeekly')}>
          <BarChart bars={purchaseBars} format={format} ariaLabel={t('analytics.purchasesWeekly')} />
          <DataTable
            columns={[t('table.week'), t('table.count')]}
            rows={purchaseBars.map((b) => [b.label, format(b.value)])}
          />
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card title={t('analytics.gifts')}>
          <Funnel
            format={format}
            steps={[
              { label: t('analytics.giftPaid'), value: gifts.paid },
              { label: t('analytics.giftOpened'), value: gifts.opened },
              { label: t('analytics.giftRedeemed'), value: gifts.redeemed },
              { label: t('analytics.giftUsed'), value: gifts.used },
            ]}
          />
        </Card>
        <Card title={t('analytics.purchase')}>
          <Donut
            format={format}
            total={format(purchase.own + purchase.gift)}
            caption={t('analytics.purchaseTotal')}
            ariaLabel={t('analytics.purchase')}
            slices={[
              { label: t('analytics.purchaseOwn'), value: purchase.own, color: 'var(--chart-series)' },
              { label: t('analytics.purchaseGift'), value: purchase.gift, color: 'var(--color-secondary)' },
            ]}
          />
          <p className="sv-muted mt-6 text-sm">
            {daysToPurchase === null
              ? t('analytics.noPurchases')
              : t('analytics.daysToPurchase', {
                  days: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(daysToPurchase),
                })}
          </p>
        </Card>
      </div>

      <Card title={t('analytics.templates')}>
        <BarList
          format={format}
          items={templateRows.map((row) => ({
            label: templateName(row.template),
            value: row.started,
            note: t('analytics.templatePaid', { paid: format(row.paid), started: format(row.started) }),
          }))}
        />
      </Card>

      <Card title={t('analytics.stages')}>
        <p className="sv-muted mb-5 text-sm">{t('analytics.stagesHint')}</p>
        <Funnel format={format} steps={stages.map((s) => ({ label: t(`stage.${s.stage}`), value: s.reached }))} />
        <DataTable
          columns={[t('analytics.stage'), t('analytics.stageNow')]}
          rows={stages.map((s) => [t(`stage.${s.stage}`), format(s.current)])}
        />
      </Card>
    </div>
  );
}
