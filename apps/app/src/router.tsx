import { createBrowserRouter, Navigate, Outlet, ScrollRestoration, type RouteObject } from 'react-router';
import { AppLayout } from './layout/app-layout';
import { BookPage } from './pages/book/book-page';
import { Case } from './pages/support/case';
import { Contact } from './pages/support/contact';
import { Feedback } from './pages/support/feedback';
import { GiftBuy } from './pages/gifts/gift-buy';
import { GiftCode } from './pages/gifts/gift-code';
import { GiftDetail } from './pages/gifts/gift-detail';
import { GiftPrint } from './pages/gifts/gift-print';
import { GiftRedeem } from './pages/gifts/gift-redeem';
import { Gifts } from './pages/gifts/gifts';
import { Help } from './pages/support/help';
import { Library } from './pages/library/library';
import { Login } from './pages/auth/login';
import { PlaceholderPage } from './pages/placeholder-page';
import { RequireProfile } from './layout/require-profile';
import { ResetPassword } from './pages/auth/reset-password';
import { RouteError } from './layout/route-error';
import { Settings, SettingsDetail } from './pages/account/settings';
import { Signup } from './pages/auth/signup';
import { BookEntry } from './pages/book/book-entry';
import { BookSetupFlow } from './pages/book/book-setup';
import { Facts } from './pages/book/facts';
import { Interview } from './pages/book/interview';
import { Memories } from './pages/book/memories';
import { Answers, AnswerTopic } from './pages/book/answers';
import { Outline } from './pages/book/outline';
import { Ready } from './pages/book/ready';
import { Review, ReviewChapter } from './pages/book/review';
import { Sample } from './pages/book/sample';
import { Story } from './pages/book/story';
import { Topics } from './pages/book/topics';
import { Voice } from './pages/book/voice';
import { Welcome } from './pages/auth/welcome';

const routes: RouteObject[] = [
  { path: '/login', element: <Login /> },
  { path: '/signup', element: <Signup /> },
  { path: '/reset-password', element: <ResetPassword /> },
  { path: '/gift/:code', element: <GiftRedeem /> },
  { path: '/gifts/redeem', element: <GiftCode /> },
  { path: '/welcome', element: <Welcome /> },
  {
    element: <RequireProfile />,
    children: [
      { path: '/books/create', element: <BookSetupFlow /> },
      { path: '/gifts/:id/print', element: <GiftPrint /> },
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
      { path: '/books/:id/voice', element: <Voice /> },
      { path: '/books/:id/sample', element: <Sample /> },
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
              { path: '/orders', element: <PlaceholderPage title="account.orders" /> },
              { path: '/payment', element: <PlaceholderPage title="account.payment" /> },
              { path: '/settings', element: <Settings /> },
              { path: '/settings/account', element: <SettingsDetail section="account" /> },
              { path: '/settings/display', element: <SettingsDetail section="display" /> },
              { path: '/settings/devices', element: <SettingsDetail section="devices" /> },
              { path: '/family', element: <PlaceholderPage title="account.family" /> },
              { path: '/books/:id/edit', element: <BookPage section="editor" /> },
              { path: '/books/:id/read', element: <Ready /> },
              { path: '/books/:id/listen', element: <BookPage section="player" /> },
            ],
          },
        ],
      },
    ],
  },
  // Ukendte adresser, også det gamle /library, ender på overblikket.
  { path: '*', element: <Navigate to="/" replace /> },
];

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
