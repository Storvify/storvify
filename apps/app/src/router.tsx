import { createBrowserRouter, Navigate, Outlet, ScrollRestoration, useParams, type RouteObject } from 'react-router';
import { AppLayout } from './layout/app-layout';
import { BookPage } from './pages/book/book-page';
import { Case } from './pages/support/case';
import { Contact } from './pages/support/contact';
import { Feedback } from './pages/support/feedback';
import { GiftBuy } from './pages/gifts/gift-buy';
import { GiftCode } from './pages/gifts/gift-code';
import { GiftDetail } from './pages/gifts/gift-detail';
import { GiftRedeem } from './pages/gifts/gift-redeem';
import { Gifts } from './pages/gifts/gifts';
import { Help } from './pages/support/help';
import { Family } from './pages/account/family';
import { Invite } from './pages/invite/invite';
import { Library } from './pages/library/library';
import { Login } from './pages/auth/login';
import { Orders } from './pages/orders/orders';
import { PlaceholderPage } from './pages/placeholder-page';
import { RequireProfile } from './layout/require-profile';
import { ResetPassword } from './pages/auth/reset-password';
import { RouteError } from './layout/route-error';
import { Settings, SettingsDetail } from './pages/account/settings';
import { Signup } from './pages/auth/signup';
import { BookEntry } from './pages/book/book-entry';
import { BookHome } from './pages/book/book-home';
import { BookSetupFlow } from './pages/book/book-setup';
import { Facts } from './pages/book/facts';
import { Interview } from './pages/book/interview';
import { Memories } from './pages/book/memories';
import { Answers, AnswerTopic } from './pages/book/answers';
import { Outline } from './pages/book/outline';
import { Review, ReviewChapter } from './pages/book/review';
import { Sample } from './pages/book/sample';
import { Buy } from './pages/book/buy';
import { Story } from './pages/book/story';
import { Topics } from './pages/book/topics';
import { Welcome } from './pages/auth/welcome';

const routes: RouteObject[] = [
  { path: '/login', element: <Login /> },
  { path: '/signup', element: <Signup /> },
  { path: '/reset-password', element: <ResetPassword /> },
  { path: '/gift/:code', element: <GiftRedeem /> },
  { path: '/gifts/redeem', element: <GiftCode /> },
  { path: '/invite/:token', element: <Invite /> },
  { path: '/welcome', element: <Welcome /> },
  {
    element: <RequireProfile />,
    children: [
      { path: '/books/create', element: <BookSetupFlow /> },
      { path: '/books/create/:step', element: <BookSetupFlow /> },
      { path: '/books/:id', element: <BookEntry /> },
      { path: '/books/:id/setup/:step', element: <BookSetupFlow /> },
      { path: '/books/:id/story', element: <Story /> },
      { path: '/books/:id/interview', element: <Interview /> },
      { path: '/books/:id/topics', element: <Topics /> },
      { path: '/books/:id/memories', element: <Memories /> },
      { path: '/books/:id/facts', element: <Facts /> },
      { path: '/books/:id/outline', element: <Outline /> },
      { path: '/books/:id/review', element: <Review /> },
      { path: '/books/:id/review/:number', element: <ReviewChapter /> },
      { path: '/books/:id/answers', element: <Answers /> },
      { path: '/books/:id/answers/:topic', element: <AnswerTopic /> },
      { path: '/books/:id/sample', element: <Sample /> },
      { path: '/books/:id/buy', element: <Buy /> },
      // Oplæsningen havde sin egen side; gamle links sendes til bogens trin.
      { path: '/books/:id/voicing', element: <BookEntry /> },
      {
        element: <AppLayout />,
        children: [
          {
            // Fejler en side i layoutet, bliver menuen stående.
            errorElement: <RouteError inLayout />,
            children: [
              { index: true, element: <Library /> },
              { path: '/gifts', element: <Gifts /> },
              { path: '/gifts/new', element: <GiftBuy /> },
              { path: '/gifts/:id', element: <GiftDetail /> },
              { path: '/help', element: <Help /> },
              { path: '/help/cases/:number', element: <Case /> },
              { path: '/contact', element: <Contact /> },
              { path: '/feedback', element: <Feedback /> },
              { path: '/orders', element: <Orders /> },
              { path: '/orders/:id', element: <Orders /> },
              { path: '/payment', element: <PlaceholderPage title="account.payment" /> },
              { path: '/settings', element: <Settings /> },
              { path: '/settings/account', element: <SettingsDetail section="account" /> },
              { path: '/settings/display', element: <SettingsDetail section="display" /> },
              { path: '/settings/theme', element: <SettingsDetail section="theme" /> },
              { path: '/settings/privacy', element: <SettingsDetail section="privacy" /> },
              { path: '/settings/devices', element: <SettingsDetail section="devices" /> },
              { path: '/family', element: <Family /> },
              { path: '/books/:id/edit', element: <BookPage section="editor" /> },
              // Bogsiden. Afspilleren åbnes herfra (fase 2), så lyt-links lander her.
              { path: '/books/:id/read', element: <BookHome />, handle: { immersive: true } },
              { path: '/books/:id/listen', element: <ToBookHome /> },
            ],
          },
        ],
      },
    ],
  },
  // Ukendte adresser, også det gamle /library, ender på overblikket.
  { path: '*', element: <Navigate to="/" replace /> },
];

function ToBookHome() {
  const { id = '' } = useParams();
  return <Navigate to={`/books/${id}/read`} replace />;
}

// En ny side starter altid øverst, også når man kom fra bunden af den forrige
// (fx via menuen på telefonen). Tilbage-knappen finder stedet, man var.
function Root() {
  return (
    <>
      <ScrollRestoration />
      <Outlet />
    </>
  );
}

// Fejlsiden øverst fanger alt, der ikke står i layoutet, også login og bogens trin.
export const router = createBrowserRouter([{ element: <Root />, errorElement: <RouteError />, children: routes }]);
