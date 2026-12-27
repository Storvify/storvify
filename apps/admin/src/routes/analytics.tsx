import { useAdminAnalytics } from '@storvify/api-client';
import { BookTemplateIdSchema, type WeeklyCount } from '@storvify/shared';
import { BarChart } from '../components/bar-chart';
import { BarList } from '../components/bar-list';
import { Card } from '../components/card';
import { Delta } from '../components/delta';
import { Donut } from '../components/donut';
import { Funnel } from '../components/funnel';
import { OverviewSkeleton } from '../components/skeleton';
import { Figure, StatTile } from '../components/stat-tile';
import { LoadState } from '../components/support-parts';
import { SectionHeader } from '../components/section-header';
import { useI18n } from '../i18n/i18n';

// Bøger, køb og gaver fra databasen via api'en (GET /admin/metrics/analytics).
// Alle brugere tæller med, også dem uden analyse-samtykke.
export function Analytics() {
  const { t, locale } = useI18n();
  const analytics = useAdminAnalytics();

  const number = new Intl.NumberFormat(locale);
  const format = (n: number) => number.format(Math.round(n));
  const header = <SectionHeader />;

  if (!analytics.data) {
    return (
      <div className="space-y-6">
        {header}
        <LoadState
          pending={analytics.isPending}
          error={analytics.error}
          skeleton={<OverviewSkeleton />}
        />
      </div>
    );
  }

  const { books, paidBooks, revenue, giftCards, purchases, stages, templates, purchase, gifts } =
    analytics.data;
  const weekBars = (weekly: WeeklyCount[]) =>
    weekly.map((w) => ({
      label: String(w.week),
      tooltipLabel: t('analytics.week', { week: w.week }),
      value: w.count,
    }));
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

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-12">
        <Card title={t('analytics.booksWeekly')} className="md:col-span-2 xl:col-span-8 xl:row-span-3">
          <div className="space-y-5">
            <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
              <Figure value={format(books.total)} />
              <Delta now={books.total} before={books.previous} className="pb-0.5" />
            </div>
            <BarChart bars={bookBars} format={format} ariaLabel={t('analytics.booksWeekly')} height={340} />
          </div>
        </Card>
        <StatTile
          label={t('analytics.revenue')}
          value={format(revenue.total / 100)}
          unit="kr."
          change={revenue}
          className="md:col-span-2 xl:col-span-4"
        />
        <StatTile
          label={t('analytics.paidBooks')}
          value={format(paidBooks.total)}
          change={paidBooks}
          className="xl:col-span-4"
        />
        <StatTile
          label={t('analytics.giftCards')}
          value={format(giftCards.total)}
          change={giftCards}
          className="xl:col-span-4"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <Card title={t('analytics.purchasesWeekly')} className="xl:col-span-7">
          <BarChart bars={purchaseBars} format={format} ariaLabel={t('analytics.purchasesWeekly')} />
        </Card>
        {/* Kortet strækkes til tragt-kortets højde, så indholdet centreres lodret. */}
        <Card title={t('analytics.purchase')} className="flex flex-col xl:col-span-5">
          <div className="flex flex-1 flex-col justify-center">
            <Donut
              format={format}
              total={format(purchase.own + purchase.gift)}
              caption={t('analytics.purchaseTotal')}
              ariaLabel={t('analytics.purchase')}
              slices={[
                { label: t('analytics.purchaseOwn'), value: purchase.own, color: 'var(--chart-series)' },
                { label: t('analytics.purchaseGift'), value: purchase.gift, color: 'var(--chart-now)' },
              ]}
            />
          </div>
        </Card>
        <Card title={t('analytics.stages')} className="xl:col-span-7">
          <p className="sv-muted mb-5 text-sm">{t('analytics.stagesHint')}</p>
          <Funnel
            format={format}
            steps={stages.map((s) => ({ label: t(`stage.${s.stage}`), value: s.reached }))}
          />
        </Card>
        <div className="grid content-start gap-4 xl:col-span-5">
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
        </div>
      </div>
    </div>
  );
}
