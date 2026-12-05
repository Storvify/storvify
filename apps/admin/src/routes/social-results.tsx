import { useSocialResults } from '@storvify/api-client';
import { PostProfileSchema, SOCIAL_RESULT_DAYS, type PostProfile, type SocialResultsFilter } from '@storvify/shared';
import { useState } from 'react';
import { BarList } from '../components/bar-list';
import { Card } from '../components/card';
import { OverviewSkeleton } from '../components/skeleton';
import { StatTile } from '../components/stat-tile';
import { badgeClass, FilterChips, LoadState, PageHeader } from '../components/support-parts';
import { useI18n } from '../i18n/i18n';

// Resultater: tallene fra Meta for vores udgivne opslag (post_metrics, hentes
// hver nat). Den bedste er kandidaten til en annonce, som også sendes til
// Google Chat om mandagen.
export function SocialResults() {
  const { t, locale } = useI18n();
  const [days, setDays] = useState<SocialResultsFilter['days']>(30);
  const [profile, setProfile] = useState<PostProfile | undefined>(undefined);
  const results = useSocialResults({ days, profile });
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const format = (n: number) => number.format(n);
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });

  const period = (
    <FilterChips
      label={t('results.period')}
      options={SOCIAL_RESULT_DAYS.map((d) => ({ value: d, label: t('results.days', { days: d }) }))}
      value={days}
      onChange={(value) => value && setDays(value)}
    />
  );
  const profileFilter = (
    <FilterChips
      label={t('results.profile')}
      options={[
        { value: undefined, label: t('results.allProfiles') },
        ...PostProfileSchema.options.map((p) => ({ value: p, label: t(`social.profileName.${p}`) })),
      ]}
      value={profile}
      onChange={setProfile}
    />
  );
  const header = (
    <PageHeader
      title={t('nav.results')}
      lead={t('results.lead')}
      action={
        <div className="flex flex-col items-end gap-2">
          {period}
          {profileFilter}
        </div>
      }
    />
  );

  if (!results.data) {
    return (
      <div className="space-y-6">
        {header}
        <LoadState pending={results.isPending} error={results.error} skeleton={<OverviewSkeleton />} />
      </div>
    );
  }

  const data = results.data;
  const note = (posts: number) => t('results.posts', { count: posts });

  return (
    <div className="space-y-6">
      {header}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label={t('results.published')} value={format(data.posts)} hint={t('results.publishedHint')} />
        <StatTile label={t('results.reach')} value={format(data.reach)} />
        <StatTile label={t('results.interactions')} value={format(data.interactions)} hint={t('results.interactionsHint')} />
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
            <ol className="divide-y divide-base-300">
              {data.top.map((post, i) => (
                <li key={post.id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                  {post.mediaType === 'video' ? (
                    <video src={post.mediaUrl} muted className="size-20 shrink-0 rounded-xl bg-base-300 object-cover" />
                  ) : (
                    <img src={post.mediaUrl} alt="" className="size-20 shrink-0 rounded-xl bg-base-300 object-cover" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="flex flex-wrap items-center gap-2 text-[14px]">
                      {i === 0 && <span className={`${badgeClass} bg-primary/15 font-medium`}>{t('results.adsCandidate')}</span>}
                      <span className="font-medium">{t(`results.format.${post.mediaType}`)}</span>
                      <span className={`${badgeClass} bg-base-300`}>{t(`social.profile.${post.profile}`)}</span>
                      {post.campaignTitle && <span className={`${badgeClass} bg-base-300`}>{post.campaignTitle}</span>}
                      <span className="sv-muted">{dateFormat.format(new Date(post.publishedAt))}</span>
                    </p>
                    <p className="line-clamp-2 text-[15px]">{post.caption}</p>
                    <p className="sv-muted flex flex-wrap gap-x-4 text-[14px]">
                      <span>{t('results.postInteractions', { count: format(post.interactions) })}</span>
                      <span>{t('results.postReach', { count: format(post.reach) })}</span>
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
