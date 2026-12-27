import { useCampaigns, useSocialResults } from '@storvify/api-client';
import {
  PostProfileSchema,
  SOCIAL_RESULT_DAYS,
  type Money,
  type PostProfile,
  type SocialResultsFilter,
} from '@storvify/shared';
import { useState } from 'react';
import { BarList } from '../components/bar-list';
import { Card } from '../components/card';
import { OverviewSkeleton } from '../components/skeleton';
import { StatTile } from '../components/stat-tile';
import { badgeClass, formatDateTime, LoadState } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';
import { SectionHeader } from '../components/section-header';
import { formatMoney } from '../lib/format';

// Resultater: tallene fra Meta for vores udgivne opslag (post_metrics, hentes
// hver nat), evt. kun for én profil eller én kampagne. Den bedste er
// kandidaten til en annonce, som også sendes til Google Chat om mandagen.
export function SocialResults() {
  const { t, locale } = useI18n();
  const [days, setDays] = useState<SocialResultsFilter['days']>(30);
  const [profile, setProfile] = useState<PostProfile | undefined>(undefined);
  const [campaign, setCampaign] = useState('');
  const campaigns = useCampaigns().data?.items ?? [];
  const results = useSocialResults({ days, profile, campaign: campaign || undefined });
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const format = (n: number) => number.format(n);
  const money = (revenue: Money[]) =>
    revenue.map((m) => formatMoney(m.amount, m.currency, locale)).join('  ');

  // Filtrene står i én række under fanerne, som små segmenter i samme stil
  // som fanerne, i stedet for en stak oppe ved titlen.
  const toolbar = (
    <div className="flex flex-wrap items-center gap-2">
      <Segmented
        label={t('results.period')}
        options={SOCIAL_RESULT_DAYS.map((d) => ({ value: d, label: t('results.days', { days: d }) }))}
        value={days}
        onChange={(value) => value && setDays(value)}
      />
      <Segmented
        label={t('results.profile')}
        options={[
          { value: undefined, label: t('results.allProfiles') },
          ...PostProfileSchema.options.map((p) => ({
            value: p,
            label: t(`social.profileName.${p}`),
          })),
        ]}
        value={profile}
        onChange={setProfile}
      />
      {campaigns.length > 0 && (
        <select
          aria-label={t('results.campaign')}
          value={campaign}
          onChange={(event) => setCampaign(event.target.value)}
          className="select select-sm h-9 w-auto rounded-full !border-0 !bg-base-200 text-[14px]"
        >
          <option value="">{t('results.allCampaigns')}</option>
          {campaigns.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      )}
    </div>
  );
  const header = (
    <>
      <SectionHeader />
      {toolbar}
    </>
  );

  if (!results.data) {
    return (
      <div className="space-y-6">
        {header}
        <LoadState
          pending={results.isPending}
          error={results.error}
          skeleton={<OverviewSkeleton />}
        />
      </div>
    );
  }

  const data = results.data;
  const note = (posts: number) => t('results.posts', { count: posts });

  return (
    <div className="space-y-6">
      {header}
      <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-5">
        <StatTile
          label={t('results.published')}
          value={format(data.posts)}
          hint={t('results.publishedHint')}
        />
        <StatTile label={t('results.reach')} value={format(data.reach)} />
        <StatTile
          label={t('results.interactions')}
          value={format(data.interactions)}
          hint={t('results.interactionsHint')}
        />
        <StatTile
          label={t('results.visits')}
          value={data.visits === null ? '–' : format(data.visits)}
          hint={t(data.visits === null ? 'results.noVisits' : 'results.visitsHint')}
        />
        <StatTile
          label={t('results.purchases')}
          value={format(data.purchases)}
          hint={data.revenue.length > 0 ? money(data.revenue) : t('results.purchasesHint')}
        />
      </div>
      {data.posts === 0 ? (
        <Card>
          <p className="sv-muted py-6 text-center">{t('results.empty')}</p>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title={t('results.byFormat')}>
              <BarList
                format={format}
                items={data.byFormat.map((g) => ({
                  label: t(`results.format.${g.mediaType}`),
                  value: g.avgInteractions,
                  note: note(g.posts),
                }))}
              />
              <p className="sv-muted mt-4 text-sm">{t('results.avgHint')}</p>
            </Card>
            <Card title={t('results.bySlot')}>
              <BarList
                format={format}
                items={data.bySlot.map((g) => ({
                  label: t(`results.slot.${g.slot}`),
                  value: g.avgInteractions,
                  note: note(g.posts),
                }))}
              />
              <p className="sv-muted mt-4 text-sm">{t('results.avgHint')}</p>
            </Card>
          </div>
          <Card title={t('results.top')}>
            <ol className="divide-y divide-line">
              {data.top.map((post, i) => (
                <li key={post.id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                  {post.mediaType === 'video' ? (
                    <video
                      src={post.mediaUrl}
                      muted
                      className="size-20 shrink-0 rounded-xl bg-base-300 object-cover"
                    />
                  ) : (
                    <img
                      src={post.mediaUrl}
                      alt=""
                      className="size-20 shrink-0 rounded-xl bg-base-300 object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="flex flex-wrap items-center gap-2 text-[14px]">
                      {i === 0 && (
                        <span className={`${badgeClass} bg-primary/15 font-medium`}>
                          {t('results.adsCandidate')}
                        </span>
                      )}
                      <span className="font-medium">{t(`results.format.${post.mediaType}`)}</span>
                      <span className={`${badgeClass} bg-base-300`}>
                        {t(`social.profile.${post.profile}`)}
                      </span>
                      {post.campaignTitle && (
                        <span className={`${badgeClass} bg-base-300`}>{post.campaignTitle}</span>
                      )}
                      <span className="sv-muted">
                        {formatDateTime(post.publishedAt, locale)}
                      </span>
                    </p>
                    <p className="line-clamp-2 text-[15px]">{post.caption}</p>
                    <p className="sv-muted flex flex-wrap gap-x-4 text-[14px]">
                      <span>
                        {t('results.postInteractions', { count: format(post.interactions) })}
                      </span>
                      <span>{t('results.postReach', { count: format(post.reach) })}</span>
                      {post.visits !== null && post.visits > 0 && (
                        <span>{t('results.postVisits', { count: format(post.visits) })}</span>
                      )}
                      {post.purchases > 0 && (
                        <span>
                          {t('results.postPurchases', {
                            count: format(post.purchases),
                            amount: money(post.revenue),
                          })}
                        </span>
                      )}
                      {post.permalinks.map((link) => (
                        <a key={link} href={link} target="_blank" rel="noreferrer" className="link">
                          {new URL(link).hostname.replace(/^www\./, '')}
                        </a>
                      ))}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </>
      )}
    </div>
  );
}

// Et lille valg mellem få muligheder, i samme ramme som fanerne.
function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T | undefined; label: string }[];
  value: T | undefined;
  onChange: (value: T | undefined) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full bg-base-200 p-1">
      {options.map((option) => (
        <button
          key={option.value ?? 'all'}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="h-7 whitespace-nowrap rounded-full px-3 text-[14px] transition-colors hover:bg-base-300 aria-pressed:bg-base-100 aria-pressed:font-medium aria-pressed:shadow-sm"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
