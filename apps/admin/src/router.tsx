import { useEffect } from 'react';
import { createBrowserRouter, Navigate, Outlet, useLocation, useMatches } from 'react-router';
import { useI18n, type Key } from './i18n/i18n';
import { paths } from './lib/paths';
import { AdminLayout } from './routes/admin-layout';
import { Analytics } from './routes/analytics';
import { ContactRequests } from './routes/contact-requests';
import { Costs } from './routes/costs';
import { Orders } from './routes/orders';
import { Refunds } from './routes/refunds';
import { CustomerDetail, Customers } from './routes/customers';
import { ActionLogPage, GiftCardDetail, GiftCards } from './routes/gift-cards';
import { Feedback } from './routes/feedback';
import { ChapterReports } from './routes/chapter-reports';
import { FollowUps } from './routes/follow-ups';
import { BrandLibrary } from './routes/library';
import { Login } from './routes/login';
import { Overview } from './routes/overview';
import { Questions } from './routes/questions';
import { RouteError } from './routes/route-error';
import { Consents } from './routes/social';
import { SocialCalendar } from './routes/social-calendar';
import { SocialCampaigns } from './routes/social-campaigns';
import { SocialPhotos } from './routes/social-photos';
import { SocialComments } from './routes/social-comments';
import { SocialIdeas } from './routes/social-ideas';
import { SocialResults } from './routes/social-results';
import { SocialWeek } from './routes/social-week';

// Fanens titel følger siden (WCAG 2.4.2): handle.title på den dybeste route,
// der har en, ellers bare brand (Storvify Admin).
function Root() {
  const { t } = useI18n();
  const title = useMatches()
    .map((match) => (match.handle as { title?: Key } | undefined)?.title)
    .filter(Boolean)
    .pop();
  useEffect(() => {
    document.title = title ? `${t(title)} – ${t('brand')}` : t('brand');
  }, [title, t]);
  return <Outlet />;
}

// En side, der er flyttet: gamle links (fx i Google Chat) sendes videre med
// deres søgning (?week=…).
function Moved({ to }: { to: string }) {
  const { search } = useLocation();
  return <Navigate to={`${to}${search}`} replace />;
}

// Fejlsiden øverst fanger login; den i layoutet holder menuen synlig.
export const router = createBrowserRouter([
  {
    element: <Root />,
    errorElement: <RouteError />,
    children: [
      { path: paths.login, element: <Login />, handle: { title: 'login.title' } },
      {
        element: <AdminLayout />,
        children: [
          {
            errorElement: <RouteError inLayout />,
            children: [
              { index: true, element: <Overview />, handle: { title: 'overview.title' } },
              { path: paths.analytics, element: <Analytics />, handle: { title: 'analytics.title' } },
              { path: paths.costs, element: <Costs />, handle: { title: 'costs.title' } },
              { path: paths.questions, element: <Questions />, handle: { title: 'questions.title' } },
              { path: paths.followUps, element: <FollowUps />, handle: { title: 'followUps.title' } },
              {
                path: paths.chapterReports,
                element: <ChapterReports />,
                handle: { title: 'followUps.title' },
              },
              { path: paths.feedback, element: <Feedback />, handle: { title: 'feedback.title' } },
              {
                path: paths.contactRequests,
                element: <ContactRequests />,
                handle: { title: 'contact.title' },
              },
              {
                path: paths.contactRequest(':id'),
                element: <ContactRequests />,
                handle: { title: 'contact.title' },
              },
              { path: paths.users, element: <Customers />, handle: { title: 'customers.title' } },
              { path: paths.orders, element: <Orders />, handle: { title: 'users.tab.orders' } },
              {
                path: paths.giftCards,
                element: <GiftCards />,
                handle: { title: 'nav.giftCards' },
              },
              {
                path: paths.giftCard(':id'),
                element: <GiftCardDetail />,
                handle: { title: 'nav.giftCards' },
              },
              {
                path: paths.refunds,
                element: <Refunds />,
                handle: { title: 'users.tab.refunds' },
              },
              {
                path: paths.user(':id'),
                element: <CustomerDetail />,
                handle: { title: 'customers.title' },
              },
              { path: paths.social, element: <SocialWeek />, handle: { title: 'social.tab.week' } },
              {
                path: paths.calendar,
                element: <SocialCalendar />,
                handle: { title: 'social.tab.calendar' },
              },
              {
                path: paths.campaigns,
                element: <SocialCampaigns />,
                handle: { title: 'social.tab.campaigns' },
              },
              { path: '/social/calendar', element: <Moved to={paths.calendar} /> },
              { path: '/social/campaigns', element: <Moved to={paths.campaigns} /> },
              {
                path: paths.socialIdeas,
                element: <SocialIdeas />,
                handle: { title: 'social.tab.ideas' },
              },
              {
                path: paths.comments,
                element: <SocialComments />,
                handle: { title: 'social.tab.comments' },
              },
              { path: '/social/comments', element: <Moved to={paths.comments} /> },
              {
                path: paths.socialConsents,
                element: <Consents />,
                handle: { title: 'social.tab.consents' },
              },
              {
                path: paths.analyticsPosts,
                element: <SocialResults />,
                handle: { title: 'analytics.title' },
              },
              { path: '/marketing/results', element: <Moved to={paths.analyticsPosts} /> },
              { path: paths.library, element: <SocialPhotos />, handle: { title: 'nav.library' } },
              {
                path: paths.libraryLogos,
                element: <BrandLibrary kind="logo" />,
                handle: { title: 'nav.library' },
              },
              {
                path: paths.libraryElements,
                element: <BrandLibrary kind="element" />,
                handle: { title: 'nav.library' },
              },
              // Den gamle sti, så bogmærker virker.
              { path: '/marketing/photos', element: <Moved to={paths.library} /> },
              { path: paths.log, element: <ActionLogPage />, handle: { title: 'log.title' } },
            ],
          },
        ],
      },
    ],
  },
]);
