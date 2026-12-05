import { useEffect } from 'react';
import { createBrowserRouter, Outlet, useMatches } from 'react-router';
import { useI18n, type Key } from './i18n/i18n';
import { AdminLayout } from './routes/admin-layout';
import { Analytics } from './routes/analytics';
import { ContactRequests } from './routes/contact-requests';
import { Costs } from './routes/costs';
import { Refunds } from './routes/refunds';
import { CustomerDetail, Customers } from './routes/customers';
import { ActionLogPage, GiftCardDetail, GiftCards } from './routes/gift-cards';
import { Feedback } from './routes/feedback';
import { FollowUps } from './routes/follow-ups';
import { Login } from './routes/login';
import { Overview } from './routes/overview';
import { Questions } from './routes/questions';
import { RouteError } from './routes/route-error';
import { Consents } from './routes/social';
import { SocialCalendar } from './routes/social-calendar';
import { SocialCampaigns } from './routes/social-campaigns';
import { SocialIdeas } from './routes/social-ideas';
import { SocialResults } from './routes/social-results';
import { SocialWeek } from './routes/social-week';

// Fanens titel følger siden (WCAG 2.4.2): handle.title på den dybeste route,
// der har en, ellers bare Storvify Admin.
function Root() {
  const { t } = useI18n();
  const title = useMatches()
    .map((match) => (match.handle as { title?: Key } | undefined)?.title)
    .filter(Boolean)
    .pop();
  useEffect(() => {
    document.title = title ? `${t(title)} – Storvify Admin` : 'Storvify Admin';
  }, [title, t]);
  return <Outlet />;
}

// Fejlsiden øverst fanger login; den i layoutet holder menuen synlig.
export const router = createBrowserRouter([
  {
    element: <Root />,
    errorElement: <RouteError />,
    children: [
      { path: '/login', element: <Login />, handle: { title: 'login.title' } },
      {
        element: <AdminLayout />,
        children: [
          {
            errorElement: <RouteError inLayout />,
            children: [
              { index: true, element: <Overview />, handle: { title: 'overview.title' } },
              { path: '/analytics', element: <Analytics />, handle: { title: 'analytics.title' } },
              { path: '/costs', element: <Costs />, handle: { title: 'costs.title' } },
              { path: '/questions', element: <Questions />, handle: { title: 'questions.title' } },
              { path: '/follow-ups', element: <FollowUps />, handle: { title: 'followUps.title' } },
              { path: '/feedback', element: <Feedback />, handle: { title: 'feedback.title' } },
              { path: '/contact-requests', element: <ContactRequests />, handle: { title: 'contact.title' } },
              { path: '/contact-requests/:id', element: <ContactRequests />, handle: { title: 'contact.title' } },
              { path: '/users', element: <Customers />, handle: { title: 'customers.title' } },
              { path: '/users/gift-cards', element: <GiftCards />, handle: { title: 'nav.giftCards' } },
              { path: '/users/gift-cards/:id', element: <GiftCardDetail />, handle: { title: 'nav.giftCards' } },
              { path: '/users/:id', element: <CustomerDetail />, handle: { title: 'customers.title' } },
              { path: '/refunds', element: <Refunds />, handle: { title: 'refunds.title' } },
              { path: '/social', element: <SocialWeek />, handle: { title: 'social.tab.week' } },
              { path: '/social/calendar', element: <SocialCalendar />, handle: { title: 'social.tab.calendar' } },
              { path: '/social/ideas', element: <SocialIdeas />, handle: { title: 'social.tab.ideas' } },
              { path: '/social/campaigns', element: <SocialCampaigns />, handle: { title: 'social.tab.campaigns' } },
              { path: '/marketing/results', element: <SocialResults />, handle: { title: 'nav.results' } },
              { path: '/marketing/consents', element: <Consents />, handle: { title: 'nav.consents' } },
              { path: '/log', element: <ActionLogPage />, handle: { title: 'log.title' } },
            ],
          },
        ],
      },
    ],
  },
]);
