import { useState } from 'react';
import { NavLink } from 'react-router';
import { useI18n } from '../i18n/i18n';
import { IssueGiftPanel } from './customer-parts';
import { GiftIcon } from './icons';
import { PageHeader } from './support-parts';

// Valgt fane får samme bløde tone som en valgt filterknap.
const tabClass =
  'inline-flex h-10 items-center rounded-full px-4 text-[15px] text-base-content/72 transition-colors hover:text-base-content aria-[current=page]:bg-primary/15 aria-[current=page]:font-medium aria-[current=page]:text-base-content';

/**
 * Toppen af Brugere: titel, "Udsted gavekort" og fanerne Brugere og Gavekort.
 * Gavekort er en fane her, fordi mange gavekort endnu ikke hører til en bruger
 * (modtageren har ingen konto, eller køberen købte uden at logge ind).
 */
export function UsersHeader() {
  const { t } = useI18n();
  const [issuing, setIssuing] = useState(false);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('customers.title')}
        action={
          <button type="button" className="btn btn-primary" onClick={() => setIssuing(true)}>
            <GiftIcon className="size-[18px]" />
            {t('issue.title')}
          </button>
        }
      />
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
      {issuing && (
        <IssueGiftPanel
          prefill={{ customerId: null, name: '', email: '', locale: 'da' }}
          onClose={() => setIssuing(false)}
        />
      )}
    </div>
  );
}
