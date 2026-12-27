import {
  useAdminCosts,
  useRemoveFixedCost,
  useSaveFixedCost,
  useSetCostsFrom,
} from '@storvify/api-client';
import {
  FIXED_COST_NAME_MAX,
  BookTemplateIdSchema,
  type AdminCostReport,
  type FixedCost,
} from '@storvify/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { BarList } from '../components/bar-list';
import { Card } from '../components/card';
import { OverviewSkeleton } from '../components/skeleton';
import { Figure, StatTile } from '../components/stat-tile';
import {
  formatDateTime,
  LoadState,
  MutationError,
  PageHeader,
  softButton,
} from '../components/support-parts';
import { useI18n } from '../i18n/i18n';
import { paths } from '../lib/paths';
import { formatMoney, toOre } from '../lib/format';

// Hvad en bog koster os, og hvad vi tjener på den (#107), fra
// GET /admin/costs. De faste udgifter rettes her.
export function Costs() {
  const { t, locale } = useI18n();
  const costs = useAdminCosts();
  const header = <PageHeader title={t('nav.costs')} lead={t('costs.lead')} />;

  if (!costs.data) {
    return (
      <div className="space-y-6">
        {header}
        <LoadState pending={costs.isPending} error={costs.error} skeleton={<OverviewSkeleton />} />
      </div>
    );
  }

  const { perBook, budget, fixed, months, losses, rate, countsFrom } = costs.data;
  const money = (ore: number) => formatMoney(ore, 'dkk', locale);
  // Kortets store tal, med "kr." som enhed ved siden af.
  const amount = (ore: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(ore / 100);
  const fixedPerMonth = fixed.reduce((acc, cost) => acc + cost.amount, 0);
  // Bøger pr. måned, før dækningsbidraget betaler de faste udgifter.
  const breakEven = perBook.margin > 0 ? Math.ceil(fixedPerMonth / perBook.margin) : null;
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const usd = (value: number) => formatMoney(Math.round(value * 100), 'usd', locale);

  return (
    <div className="space-y-6">
      {header}

      {/* Venstre: én bog. Højre: hvor mange bøger der skal til, og hvad de skal dække. */}
      <div className="grid gap-4 xl:grid-cols-12">
        <div className="grid content-start gap-4 xl:col-span-7">
          <Card title={t('costs.margin')} meta={t('costs.netHint.books', { books: perBook.books })}>
            {/* Regnestykket for én bog: det, vi får, minus AI'en er det, der er tilbage. */}
            <div className="space-y-5">
              <Figure value={amount(perBook.margin)} unit="kr." />
              <dl className="divide-y divide-line text-[15px]">
                <SumRow
                  label={t('costs.net')}
                  note={t('costs.netHint.paid', { paid: money(perBook.paid) })}
                >
                  {money(perBook.net)}
                </SumRow>
                <SumRow label={t('costs.cost')}>{money(perBook.cost ? -perBook.cost : 0)}</SumRow>
              </dl>
            </div>
          </Card>
          <Card title={t('costs.stages')}>
            <BarList
              format={money}
              items={perBook.stages.map((row) => ({
                label: t(`costs.stage.${row.stage}`),
                value: row.cost,
              }))}
            />
          </Card>
        </div>
        <div className="grid content-start gap-4 xl:col-span-5">
          <StatTile
            label={t('costs.breakEven')}
            value={breakEven === null ? '–' : String(breakEven)}
            hint={t('costs.breakEvenHint', { fixed: money(fixedPerMonth) })}
          />
          <Card title={t('costs.fixed')}>
            <FixedCosts fixed={fixed} total={fixedPerMonth} />
          </Card>
          <Card title={t('costs.budget')}>
            <dl className="grid gap-5 text-[15px] sm:grid-cols-2">
              <Fact
                label={t('costs.textNear', { limit: usd(budget.textLimitUsd) })}
                value={String(budget.textNearLimit)}
              />
              <Fact label={t('costs.textMax')} value={usd(budget.textMaxUsd)} />
              <Fact label={t('costs.audioBooks')} value={String(budget.audioBooks)} />
              <Fact label={t('costs.audioMax')} value={percent.format(budget.audioMaxShare)} />
            </dl>
          </Card>
        </div>
      </div>

      <Card title={t('costs.months')}>
        <Months months={months} fixedPerMonth={fixedPerMonth} />
      </Card>

      <Card title={t('costs.losses')}>
        <Losses losses={losses} />
      </Card>

      <Card title={t('costs.countsFrom')}>
        <CountsFrom key={countsFrom ?? ''} countsFrom={countsFrom} />
      </Card>

      <p className="sv-muted max-w-3xl text-sm">
        {t('costs.assumptions', { rate: formatMoney(Math.round(rate * 100), 'dkk', locale) })}
      </p>
    </div>
  );
}

function SumRow({ label, note, children }: { label: string; note?: string; children: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt>
        {label}
        {note && <span className="sv-muted block text-sm">{note}</span>}
      </dt>
      <dd className="shrink-0 font-medium tabular-nums">{children}</dd>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="sv-muted text-sm">{label}</dt>
      <dd className="mt-1 text-2xl font-bold tabular-nums">{value}</dd>
    </div>
  );
}

function Months({
  months,
  fixedPerMonth,
}: {
  months: AdminCostReport['months'];
  fixedPerMonth: number;
}) {
  const { t, locale } = useI18n();
  const money = (ore: number) => formatMoney(ore, 'dkk', locale);
  // Udgifter står med minus, men 0 skal ikke vises som "-0,00 kr.".
  const minus = (ore: number) => (ore ? -ore : 0);
  const name = (month: string) =>
    new Date(`${month}-01T12:00:00Z`).toLocaleDateString(locale, {
      month: 'long',
      year: 'numeric',
    });

  return (
    <div className="overflow-x-auto">
      <table className="table text-[15px]">
        <thead>
          <tr className="sv-muted">
            <th>{t('costs.month')}</th>
            <th className="text-right">{t('costs.books')}</th>
            <th className="text-right">{t('costs.marginTotal')}</th>
            <th className="text-right">{t('costs.waste')}</th>
            <th className="text-right">{t('costs.noBook')}</th>
            <th className="text-right">{t('costs.fixedShort')}</th>
            <th className="text-right">{t('costs.result')}</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {[...months].reverse().map((row) => (
            <tr key={row.month}>
              <td className="whitespace-nowrap">{name(row.month)}</td>
              <td className="whitespace-nowrap text-right">
                {row.books}
                {row.losses > 0 && (
                  <span className="sv-muted"> ({t('costs.inMinus', { count: row.losses })})</span>
                )}
              </td>
              <td className="text-right">{money(row.margin)}</td>
              <td className="text-right">{money(minus(row.waste))}</td>
              <td className="text-right">{money(minus(row.noBook))}</td>
              <td className="text-right">{money(minus(fixedPerMonth))}</td>
              <td className={`text-right font-bold ${row.result < 0 ? 'text-error' : ''}`}>
                {money(row.result)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sv-muted mt-3 text-sm">{t('costs.monthsHint')}</p>
    </div>
  );
}

function Losses({ losses }: { losses: AdminCostReport['losses'] }) {
  const { t, locale } = useI18n();
  const money = (ore: number) => formatMoney(ore, 'dkk', locale);
  // books.template er tekst, så en ukendt bogtype vises med sit id.
  const templateName = (id: string) => {
    const known = BookTemplateIdSchema.safeParse(id);
    return known.success ? t(`template.${known.data}`) : id;
  };

  if (losses.length === 0) return <p className="sv-muted text-[15px]">{t('costs.noLosses')}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="table text-[15px]">
        <thead>
          <tr className="sv-muted">
            <th>{t('costs.book')}</th>
            <th>{t('costs.paidAt')}</th>
            <th className="text-right">{t('costs.paid')}</th>
            <th className="text-right">{t('costs.cost')}</th>
            <th className="text-right">{t('costs.margin')}</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {losses.map((book) => (
            <tr key={book.bookId}>
              <td>
                <Link to={paths.user(book.userId)} className="link">
                  {templateName(book.template)}
                </Link>
              </td>
              <td className="whitespace-nowrap">{formatDateTime(book.paidAt, locale)}</td>
              <td className="text-right">{money(book.paid)}</td>
              <td className="text-right">{money(book.cost)}</td>
              <td className="text-right font-bold text-error">{money(book.margin)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Forbrug og køb før datoen tæller ikke med, fx test før lanceringen. Intet
// slettes; datoen kan rettes eller fjernes igen.
function CountsFrom({ countsFrom }: { countsFrom: string | null }) {
  const { t } = useI18n();
  const save = useSetCostsFrom();
  const [date, setDate] = useState(countsFrom ?? '');

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate({ countsFrom: date || null });
      }}
    >
      <p className="sv-muted text-[15px]">{t('costs.countsFromHint')}</p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex w-48 flex-col gap-1.5">
          <span className="text-[15px] font-medium">{t('costs.countsFromDate')}</span>
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="input w-full"
          />
        </label>
        <button
          type="submit"
          disabled={save.isPending || date === (countsFrom ?? '')}
          className="btn btn-primary"
        >
          {t('costs.save')}
        </button>
        {countsFrom && (
          <button
            type="button"
            className="btn btn-ghost"
            disabled={save.isPending}
            onClick={() => save.mutate({ countsFrom: null })}
          >
            {t('costs.countsFromClear')}
          </button>
        )}
      </div>
      <MutationError show={save.isError} />
    </form>
  );
}

// Udgifterne rettes på stedet: én række ad gangen, og en sletning bekræftes
// med et ekstra tryk.
function FixedCosts({ fixed, total }: { fixed: FixedCost[]; total: number }) {
  const { t, locale } = useI18n();
  const [editing, setEditing] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const remove = useRemoveFixedCost();

  return (
    <div className="space-y-4">
      {fixed.length === 0 && <p className="sv-muted text-[15px]">{t('costs.fixedEmpty')}</p>}
      <ul className="divide-y divide-line">
        {fixed.map((cost) =>
          editing === cost.id ? (
            <li key={cost.id} className="py-3">
              <FixedCostForm cost={cost} onDone={() => setEditing(null)} />
            </li>
          ) : (
            <li
              key={cost.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3 text-[15px]"
            >
              <span>{cost.name}</span>
              <span className="flex items-center gap-1">
                <span className="mr-2 font-bold tabular-nums">
                  {formatMoney(cost.amount, 'dkk', locale)}
                </span>
                {confirming === cost.id ? (
                  <button
                    type="button"
                    className="btn btn-error btn-sm"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(cost.id, { onSuccess: () => setConfirming(null) })}
                  >
                    {t('costs.confirmDelete')}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setEditing(cost.id)}
                    >
                      {t('costs.edit')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setConfirming(cost.id)}
                    >
                      {t('costs.delete')}
                    </button>
                  </>
                )}
              </span>
            </li>
          ),
        )}
      </ul>
      {fixed.length > 0 && (
        <p className="flex justify-between text-[15px] font-bold">
          <span>{t('costs.fixedTotal')}</span>
          <span className="tabular-nums">{formatMoney(total, 'dkk', locale)}</span>
        </p>
      )}
      {editing === 'new' ? (
        <FixedCostForm onDone={() => setEditing(null)} />
      ) : (
        <button type="button" className={softButton} onClick={() => setEditing('new')}>
          {t('costs.add')}
        </button>
      )}
      <MutationError show={remove.isError} />
    </div>
  );
}

// Beløbet skrives i kroner og gemmes i øre.
function FixedCostForm({ cost, onDone }: { cost?: FixedCost; onDone: () => void }) {
  const { t } = useI18n();
  const save = useSaveFixedCost();
  const [name, setName] = useState(cost?.name ?? '');
  const [kroner, setKroner] = useState(cost ? String(cost.amount / 100) : '');
  const amount = toOre(kroner);
  const valid =
    name.trim() !== '' && kroner.trim() !== '' && Number.isFinite(amount) && amount >= 0;

  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid)
          save.mutate(
            { id: cost?.id, input: { name: name.trim(), amount } },
            { onSuccess: onDone },
          );
      }}
    >
      <label className="flex min-w-48 flex-1 flex-col gap-1.5">
        <span className="text-[15px] font-medium">{t('costs.fixedName')}</span>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={FIXED_COST_NAME_MAX}
          placeholder={t('costs.fixedNamePlaceholder')}
          className="input w-full"
        />
      </label>
      <label className="flex w-40 flex-col gap-1.5">
        <span className="text-[15px] font-medium">{t('costs.fixedAmount')}</span>
        <input
          inputMode="decimal"
          value={kroner}
          onChange={(event) => setKroner(event.target.value)}
          className="input w-full tabular-nums"
        />
      </label>
      <div className="flex gap-2">
        <button type="submit" disabled={!valid || save.isPending} className="btn btn-primary">
          {t('costs.save')}
        </button>
        <button type="button" onClick={onDone} className="btn btn-ghost">
          {t('costs.cancel')}
        </button>
      </div>
      <MutationError show={save.isError} className="w-full" />
    </form>
  );
}
