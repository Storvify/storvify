import { createBrowserRouter } from 'react-router';
import { AppLayout } from './routes/app-layout';
import { BookPage } from './routes/book-page';
import { CreateBook } from './routes/create-book';
import { GiftRedeem } from './routes/gift-redeem';
import { Library } from './routes/library';
import { Login } from './routes/login';
import { Onboarding } from './routes/onboarding';
import { PlaceholderPage } from './routes/placeholder-page';
import { Settings, SettingsDetail } from './routes/settings';
import { Signup } from './routes/signup';
import { Start } from './routes/start';

export const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  { path: '/signup', element: <Signup /> },
  { path: '/gift/:code', element: <GiftRedeem /> },
  { path: '/onboarding', element: <Onboarding /> },
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Start /> },
      { path: '/library', element: <Library /> },
      { path: '/gifts', element: <PlaceholderPage title="nav.gifts" /> },
      { path: '/help', element: <PlaceholderPage title="nav.help" /> },
      { path: '/profile', element: <PlaceholderPage title="nav.profile" /> },
      { path: '/orders', element: <PlaceholderPage title="account.orders" /> },
      { path: '/payment', element: <PlaceholderPage title="account.payment" /> },
      { path: '/settings', element: <Settings /> },
      { path: '/settings/account', element: <SettingsDetail section="account" /> },
      { path: '/settings/display', element: <SettingsDetail section="display" /> },
      { path: '/family', element: <PlaceholderPage title="account.family" /> },
      { path: '/books/create', element: <CreateBook /> },
      { path: '/books/:id/interview', element: <BookPage section="interview" /> },
      { path: '/books/:id/edit', element: <BookPage section="editor" /> },
      { path: '/books/:id/read', element: <BookPage section="reader" /> },
      { path: '/books/:id/listen', element: <BookPage section="player" /> },
    ],
  },
]);
