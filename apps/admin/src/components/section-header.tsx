import { useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { useI18n, type Key } from '../i18n/i18n';
import { paths } from '../lib/paths';
import { currentPage } from '../lib/sections';
import { useQueues } from '../lib/use-queues';
import { IssueGiftPanel } from './customer-parts';
import { GiftIcon } from './icons';
import { Tabs } from './tab-header';

// Beskrivelsen under titlen, for de sider der har en.
const leads: Partial<Record<string, Key>> = {
  [paths.analytics]: 'analytics.lead',
  [paths.analyticsPosts]: 'results.lead',
  [paths.followUps]: 'followUps.lead',
  [paths.chapterReports]: 'chapterReports.lead',
  [paths.social]: 'social.weekLead',
  [paths.socialIdeas]: 'social.ideasLead',
  [paths.socialConsents]: 'social.consentsLead',
  [paths.campaigns]: 'social.campaignsLead',
};

/**
 * Toppen af en side med faner: fanerne til venstre, evt. en handling til højre
 * og fanens beskrivelse under. Menuen og den valgte fane viser, hvor man er, så
 * titlen er kun til skærmlæsere. Fanerne har en fast plads, så de ikke flytter
 * sig, når man skifter.
 */
export function SectionHeader({ title, action }: { title?: string; action?: ReactNode }) {
  const { t } = useI18n();
  const queues = useQueues();
  const { item, page } = currentPage(useLocation().pathname);
  const lead = leads[page.to];
  return (
    <header data-page-head className="space-y-4">
      <h1 className="sr-only">{title ?? t(item.label)}</h1>
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-4">
        {item.tabs && (
          <Tabs
            id="page"
            label={t('nav.tabs', { title: t(item.label) })}
            tabs={item.tabs.map(({ to, label, queue }) => ({
              to,
              title: t(label),
              count: (queue && queues[queue]) ?? 0,
            }))}
          />
        )}
        {action}
      </div>
      {lead && <p className="sv-muted max-w-2xl">{t(lead)}</p>}
    </header>
  );
}

/** Toppen af Brugere, Ordrer, Gavekort og Refusioner: titel efter fanen, og "Udsted gavekort" kan nås fra dem alle. */
export function UsersHeader() {
  const { t } = useI18n();
  const { page } = currentPage(useLocation().pathname);
  const [issuing, setIssuing] = useState(false);
  return (
    <>
      <SectionHeader
        title={t(page.label)}
        action={
          <button type="button" className="btn btn-primary" onClick={() => setIssuing(true)}>
            <GiftIcon className="size-[18px]" />
            {t('issue.title')}
          </button>
        }
      />
      {issuing && (
        <IssueGiftPanel
          prefill={{ customerId: null, name: '', email: '', locale: 'da' }}
          onClose={() => setIssuing(false)}
        />
      )}
    </>
  );
}
