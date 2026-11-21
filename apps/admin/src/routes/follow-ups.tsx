import {
  useAdminFollowUpReportAnswers,
  useAdminFollowUpReports,
  useAdminFollowUpStats,
  useReviewFollowUpReport,
} from '@storvify/api-client';
import {
  AdminFollowUpReportFilterSchema,
  FOLLOW_UP_ASSUMES,
  FOLLOW_UP_HARD,
  FOLLOW_UP_TOLD,
  type AdminFollowUpReport,
  type AdminFollowUpStats,
  type FollowUpReportVerdict,
} from '@storvify/shared';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Card } from '../components/card';
import { RowsSkeleton } from '../components/skeleton';
import { badgeClass, FilterChips, formatDateTime, LoadState, PageHeader, Pager } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';

// Moderering af AI'ens opfølgende spørgsmål (M9, #103). Øverst et overblik pr.
// promptversion; herunder de spørgsmål, fortællerne har meldt med "Passer
// ikke?". En melding vurderes som rimelig (AI'en tog fejl) eller ikke rimelig.
// Fortællerens svar hentes først, når en melding åbnes. Filteret står i
// adressen, så det overlever genindlæsning.
export function FollowUps() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const verdict = AdminFollowUpReportFilterSchema.shape.verdict.safeParse(params.get('verdict') ?? undefined).data;
  const offset = Number(params.get('offset')) || 0;
  const list = useAdminFollowUpReports({ verdict, offset });
  const stats = useAdminFollowUpStats();

  const setFilter = (key: string, value: string | number | undefined) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value === undefined || value === '' || value === 0) next.delete(key);
      else next.set(key, String(value));
      if (key !== 'offset') next.delete('offset');
      return next;
    });

  return (
    <div className="space-y-6">
      <PageHeader title={t('followUps.title')} lead={t('followUps.lead')} />
      {stats.data && <Stats stats={stats.data} />}

      <FilterChips
        label={t('followUps.filter')}
        value={verdict}
        onChange={(value) => setFilter('verdict', value)}
        options={[
          { value: undefined, label: t('followUps.all') },
          { value: 'new' as const, label: t('followUps.new') },
          { value: 'reasonable' as const, label: t('followUps.verdict.reasonable') },
          { value: 'not_reasonable' as const, label: t('followUps.verdict.not_reasonable') },
        ]}
      />

      <LoadState pending={list.isPending} error={list.error} skeleton={<RowsSkeleton />} />
      {list.data && (
        <>
          {list.data.items.length === 0 ? (
            <Card>
              <p className="sv-muted py-6 text-center">{t('followUps.empty')}</p>
            </Card>
          ) : (
            <ul className="divide-y divide-base-300 overflow-hidden rounded-box border border-base-300 bg-base-200">
              {list.data.items.map((item) => (
                <ReportRow key={item.id} item={item} />
              ))}
            </ul>
          )}
          <Pager offset={offset} total={list.data.total} onChange={(value) => setFilter('offset', value)} />
        </>
      )}
    </div>
  );
}

// Pr. promptversion: lavede, frasorterede (og på hvilket af Jevs tal) og
// meldte spørgsmål, så man kan se, om en ny version er bedre.
function Stats({ stats }: { stats: AdminFollowUpStats }) {
  const { t } = useI18n();
  if (stats.versions.length === 0) return null;
  return (
    <Card title={t('followUps.statsTitle')}>
      <div className="-mx-2 overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>{t('followUps.version')}</th>
              <th className="text-right">{t('followUps.generated')}</th>
              <th className="text-right">{t('followUps.filtered')}</th>
              <th className="text-right">{t('followUps.score.told')}</th>
              <th className="text-right">{t('followUps.score.assumes')}</th>
              <th className="text-right">{t('followUps.score.hard')}</th>
              <th className="text-right">{t('followUps.reported')}</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {stats.versions.map((row) => (
              <tr key={row.promptVersion}>
                <td className="font-medium">{row.promptVersion}</td>
                <td className="text-right">{row.generated}</td>
                <td className="text-right">{row.filtered}</td>
                <td className="text-right">{row.filteredBy.told}</td>
                <td className="text-right">{row.filteredBy.assumes}</td>
                <td className="text-right">{row.filteredBy.hard}</td>
                <td className="text-right">{row.reported}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="sv-muted mt-3 text-sm">{t('followUps.statsNote')}</p>
    </Card>
  );
}

// Én melding. Et klik folder den ud, henter fortællerens svar og viser knapperne.
function ReportRow({ item }: { item: AdminFollowUpReport }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const answers = useAdminFollowUpReportAnswers(item.id, open);
  const review = useReviewFollowUpReport();
  const verdict = (value: FollowUpReportVerdict) => review.mutate({ reportId: item.id, verdict: value });

  return (
    <li>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full items-start gap-3 px-4 py-5 text-left hover:bg-base-300/50 sm:px-6"
      >
        <span className="min-w-0 flex-1 space-y-1.5">
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px]">
            <span className="font-medium">{item.topic}</span>
            <span className="sv-muted text-sm">{formatDateTime(item.createdAt, locale)}</span>
            <span className={`${badgeClass} bg-base-300`}>{t(`followUps.kind.${item.question.kind}`)}</span>
            <span className={`${badgeClass} bg-secondary text-secondary-content`}>
              {t(`followUps.reason.${item.reason}`)}
            </span>
            {item.verdict && (
              <span className={`${badgeClass} ${item.verdict === 'reasonable' ? 'bg-primary text-primary-content' : 'bg-base-300'}`}>
                {t(`followUps.verdict.${item.verdict}`)}
              </span>
            )}
          </span>
          <span className="block text-base font-bold leading-relaxed">{item.question.text}</span>
          {item.note && <span className="block whitespace-pre-wrap text-base leading-relaxed">“{item.note}”</span>}
          <Scores question={item.question} />
        </span>
      </button>
      {open && (
        <div className="-mt-1 space-y-4 px-4 pb-5 sm:px-6">
          <div className="rounded-box border border-base-300 bg-base-100 px-4 py-3">
            <p className="sv-eyebrow mb-2">{t('followUps.answers')}</p>
            {answers.isPending ? (
              <span className="loading loading-dots loading-sm" />
            ) : answers.data && answers.data.answers.length > 0 ? (
              <div className="space-y-3 text-[15px] leading-relaxed">
                {answers.data.answers.map((answer, i) => (
                  <p key={i} className="whitespace-pre-wrap">{answer}</p>
                ))}
              </div>
            ) : (
              <p className="sv-muted text-[15px]">{t('followUps.noAnswers')}</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => verdict('reasonable')}
              disabled={review.isPending}
              aria-pressed={item.verdict === 'reasonable'}
              className="btn btn-primary"
            >
              {t('followUps.markReasonable')}
            </button>
            <button
              type="button"
              onClick={() => verdict('not_reasonable')}
              disabled={review.isPending}
              aria-pressed={item.verdict === 'not_reasonable'}
              className="btn btn-ghost border-base-300"
            >
              {t('followUps.markNotReasonable')}
            </button>
          </div>
          {review.isError && <p className="text-error text-[15px]">{t('support.error')}</p>}
        </div>
      )}
    </li>
  );
}

// Jevs tre tal ved spørgsmålet. Et tal over grænsen er fremhævet, fordi det
// ville have sorteret spørgsmålet fra. Mangler tallene, er spørgsmålet fra før
// de blev gemt (#102).
function Scores({ question }: { question: AdminFollowUpReport['question'] }) {
  const { t } = useI18n();
  const { told, assumes, hard, promptVersion } = question;
  const scores = [
    { key: 'told' as const, value: told, limit: FOLLOW_UP_TOLD },
    { key: 'assumes' as const, value: assumes, limit: FOLLOW_UP_ASSUMES },
    { key: 'hard' as const, value: hard, limit: FOLLOW_UP_HARD },
  ];
  return (
    <span className="sv-muted flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
      {told === null ? (
        <span>{t('followUps.noScores')}</span>
      ) : (
        scores.map(({ key, value, limit }) => (
          <span key={key} className={value !== null && value > limit ? 'font-bold text-error' : ''}>
            {t(`followUps.score.${key}`)} {value?.toFixed(2)}
          </span>
        ))
      )}
      {promptVersion && <span>{promptVersion}</span>}
    </span>
  );
}
