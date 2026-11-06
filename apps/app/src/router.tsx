import { createBrowserRouter, Navigate } from 'react-router';
import { AppLayout } from './routes/app-layout';
import { BookPage } from './routes/book-page';
import { Contact } from './routes/contact';
import { Feedback } from './routes/feedback';
import { GiftRedeem } from './routes/gift-redeem';
import { Help } from './routes/help';
import { Library } from './routes/library';
import { Login } from './routes/login';
import { PlaceholderPage } from './routes/placeholder-page';
import { RequireProfile } from './routes/require-profile';
import { Settings, SettingsDetail } from './routes/settings';
import { Signup } from './routes/signup';
import { BookEntry } from './routes/book-entry';
import { BookSetupFlow } from './routes/book-setup';
import { Facts } from './routes/facts';
import { Interview } from './routes/interview';
import { Memories } from './routes/memories';
import { Outline } from './routes/outline';
import { Story } from './routes/story';
import { Welcome } from './routes/welcome';

export const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  { path: '/signup', element: <Signup /> },
  { path: '/gift/:code', element: <GiftRedeem /> },
  { path: '/welcome', element: <Welcome /> },
  {
    element: <RequireProfile />,
    children: [
      { path: '/books/create', element: <BookSetupFlow /> },
      { path: '/books/:id', element: <BookEntry /> },
      { path: '/books/:id/setup/:step', element: <BookSetupFlow /> },
      { path: '/books/:id/story', element: <Story /> },
      { path: '/books/:id/interview', element: <Interview /> },
      { path: '/books/:id/memories', element: <Memories /> },
      { path: '/books/:id/facts', element: <Facts /> },
      { path: '/books/:id/outline', element: <Outline /> },
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <Library /> },
          { path: '/gifts', element: <PlaceholderPage title="nav.gifts" /> },
          { path: '/help', element: <Help /> },
          { path: '/contact', element: <Contact /> },
          { path: '/feedback', element: <Feedback /> },
          { path: '/profile', element: <PlaceholderPage title="nav.profile" /> },
          { path: '/orders', element: <PlaceholderPage title="account.orders" /> },
          { path: '/payment', element: <PlaceholderPage title="account.payment" /> },
          { path: '/settings', element: <Settings /> },
          { path: '/settings/account', element: <SettingsDetail section="account" /> },
          { path: '/settings/display', element: <SettingsDetail section="display" /> },
          { path: '/family', element: <PlaceholderPage title="account.family" /> },
          { path: '/books/:id/edit', element: <BookPage section="editor" /> },
          { path: '/books/:id/read', element: <BookPage section="reader" /> },
          { path: '/books/:id/listen', element: <BookPage section="player" /> },
        ],
      },
    ],
  },
  // Ukendte adresser, også det gamle /library, ender på overblikket.
  { path: '*', element: <Navigate to="/" replace /> },
]);
