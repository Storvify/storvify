import { createBrowserRouter, Navigate, Outlet, ScrollRestoration, type RouteObject } from 'react-router';
import { AppLayout } from './routes/app-layout';
import { BookPage } from './routes/book-page';
import { Case } from './routes/case';
import { Contact } from './routes/contact';
import { Feedback } from './routes/feedback';
import { GiftCertificate } from './routes/gift-certificate';
import { GiftRedeem } from './routes/gift-redeem';
import { Gifts } from './routes/gifts';
import { Help } from './routes/help';
import { Library } from './routes/library';
import { Login } from './routes/login';
import { PlaceholderPage } from './routes/placeholder-page';
import { RequireProfile } from './routes/require-profile';
import { RouteError } from './routes/route-error';
import { Settings, SettingsDetail } from './routes/settings';
import { Signup } from './routes/signup';
import { BookEntry } from './routes/book-entry';
import { BookSetupFlow } from './routes/book-setup';
import { Facts } from './routes/facts';
import { Interview } from './routes/interview';
import { Memories } from './routes/memories';
import { Answers, AnswerTopic } from './routes/answers';
import { Outline } from './routes/outline';
import { Ready } from './routes/ready';
import { Review, ReviewChapter } from './routes/review';
import { Sample } from './routes/sample';
import { Story } from './routes/story';
import { Voice } from './routes/voice';
import { Welcome } from './routes/welcome';

const routes: RouteObject[] = [
  { path: '/login', element: <Login /> },
  { path: '/signup', element: <Signup /> },
  { path: '/gift/:code', element: <GiftRedeem /> },
  { path: '/welcome', element: <Welcome /> },
  {
    element: <RequireProfile />,
    children: [
      { path: '/books/create', element: <BookSetupFlow /> },
      { path: '/gifts/:id', element: <GiftCertificate /> },
      { path: '/books/:id', element: <BookEntry /> },
      { path: '/books/:id/setup/:step', element: <BookSetupFlow /> },
      { path: '/books/:id/story', element: <Story /> },
      { path: '/books/:id/interview', element: <Interview /> },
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
