import { useAdminChapterReports, useReviewChapterReport } from '@storvify/api-client';
import { AdminFollowUpReportFilterSchema, type AdminChapterReport } from '@storvify/shared';
import { useSearchParams } from 'react-router';
import { Card } from '../components/card';
import { SectionHeader } from '../components/section-header';
import { RowsSkeleton } from '../components/skeleton';
import { badgeClass, FilterChips, formatDateTime, LoadState, MutationError, Pager } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';

// Meldinger om bogens tekst: "Det har jeg ikke sagt" og "Anmeld teksten". Kun
// det meldte afsnit vises, aldrig resten af bogen eller hvem der meldte det.
// Filteret står i adressen, så det overlever genindlæsning.
export function ChapterReports() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const verdict = AdminFollowUpReportFilterSchema.shape.verdict.safeParse(params.get('verdict') ?? undefined).data;
  const offset = Number(params.get('offset')) || 0;
  const list = useAdminChapterReports({ verdict, offset });

  return (
    <div className="space-y-6">
      <SectionHeader />
      <FilterChips
        label={t('followUps.filter')}
        value={verdict}
        onChange={(value) => setParams(value ? { verdict: value } : {})}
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
            <ul className="divide-y divide-line overflow-hidden rounded-box border border-line bg-base-200">
              {list.data.items.map((item) => (
                <ReportRow key={item.id} item={item} />
              ))}
            </ul>
          )}
          <Pager
            offset={offset}
            total={list.data.total}
            onChange={(value) => setParams({ ...(verdict && { verdict }), offset: String(value) })}
          />
        </>
      )}
    </div>
  );
}

function ReportRow({ item }: { item: AdminChapterReport }) {
  const { t, locale } = useI18n();
  const review = useReviewChapterReport();
  return (
    <li className="space-y-3 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px]">
        <span className="font-medium">{t(`chapterReports.reason.${item.reason}`)}</span>
        <span className="sv-muted text-sm">{formatDateTime(item.createdAt, locale)}</span>
        <span className="sv-muted text-sm">{item.promptVersion}</span>
        {item.verdict && (
          <span className={`${badgeClass} ${item.verdict === 'reasonable' ? 'bg-primary text-primary-content' : 'bg-base-300'}`}>
            {t(`followUps.verdict.${item.verdict}`)}
          </span>
        )}
      </div>
      <p className="max-w-3xl whitespace-pre-wrap text-base leading-relaxed">{item.text}</p>
      {item.note && <p className="max-w-3xl whitespace-pre-wrap text-base leading-relaxed">“{item.note}”</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => review.mutate({ reportId: item.id, verdict: 'reasonable' })}
          disabled={review.isPending}
          aria-pressed={item.verdict === 'reasonable'}
          className="btn btn-primary"
        >
          {t('chapterReports.markReasonable')}
        </button>
        <button
          type="button"
          onClick={() => review.mutate({ reportId: item.id, verdict: 'not_reasonable' })}
          disabled={review.isPending}
          aria-pressed={item.verdict === 'not_reasonable'}
          className="btn btn-ghost"
        >
          {t('chapterReports.markNotReasonable')}
        </button>
      </div>
      <MutationError show={review.isError} />
    </li>
  );
}
