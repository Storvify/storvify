import { createBrowserRouter } from 'react-router';
import { AppLayout } from './routes/app-layout';
import { BookPage } from './routes/book-page';
import { CreateBook } from './routes/create-book';
import { GiftRedeem } from './routes/gift-redeem';
import { Library } from './routes/library';
import { Login } from './routes/login';
import { Onboarding } from './routes/onboarding';
import { PlaceholderPage } from './routes/placeholder-page';
import { Start } from './routes/start';

export const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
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
      { path: '/books/create', element: <CreateBook /> },
      { path: '/books/:id/interview', element: <BookPage section="interview" /> },
      { path: '/books/:id/edit', element: <BookPage section="editor" /> },
      { path: '/books/:id/read', element: <BookPage section="reader" /> },
      { path: '/books/:id/listen', element: <BookPage section="player" /> },
    ],
  },
]);
