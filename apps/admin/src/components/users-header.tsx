import { useState } from 'react';
import { NavLink, useMatch } from 'react-router';
import { useI18n } from '../i18n/i18n';
import { IssueGiftPanel } from './customer-parts';
import { GiftIcon } from './icons';
import { PageHeader } from './support-parts';

// Valgt fane får samme bløde tone som en valgt filterknap.
const tabClass =
  'inline-flex h-10 items-center rounded-full px-4 text-[15px] text-base-content/72 transition-colors hover:text-base-content aria-[current=page]:bg-primary/15 aria-[current=page]:font-medium aria-[current=page]:text-base-content';

/**
 * Toppen af Brugere: titel efter fanen, og oppe til højre fanerne Brugere og
 * Gavekort og "Udsted gavekort".
 * Gavekort er en fane her, fordi mange gavekort endnu ikke hører til en bruger
 * (modtageren har ingen konto, eller køberen købte uden at logge ind).
 */
export function UsersHeader() {
  const { t } = useI18n();
  const [issuing, setIssuing] = useState(false);
  const giftCards = useMatch('/users/gift-cards');

  return (
    <>
      <PageHeader
        title={t(giftCards ? 'users.tab.giftCards' : 'users.tab.users')}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <nav
              aria-label={t('users.tabs')}
              className="inline-flex rounded-full border border-base-300 bg-base-200 p-1"
            >
              <NavLink to="/users" end className={tabClass}>
                {t('users.tab.users')}
              </NavLink>
              <NavLink to="/users/gift-cards" className={tabClass}>
                {t('users.tab.giftCards')}
              </NavLink>
            </nav>
            <button type="button" className="btn btn-primary" onClick={() => setIssuing(true)}>
              <GiftIcon className="size-[18px]" />
              {t('issue.title')}
            </button>
          </div>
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
