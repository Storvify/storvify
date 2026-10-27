import { createBrowserRouter, Navigate } from 'react-router';
import { AppLayout } from './routes/app-layout';
import { BookPage } from './routes/book-page';
import { GiftRedeem } from './routes/gift-redeem';
import { Library } from './routes/library';
import { Onboarding } from './routes/onboarding';

export const router = createBrowserRouter([
  { path: '/gift/:code', element: <GiftRedeem /> },
  { path: '/onboarding', element: <Onboarding /> },
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to="/library" replace /> },
      { path: '/library', element: <Library /> },
      { path: '/books/:id/interview', element: <BookPage section="interview" /> },
      { path: '/books/:id/edit', element: <BookPage section="editor" /> },
      { path: '/books/:id/read', element: <BookPage section="reader" /> },
      { path: '/books/:id/listen', element: <BookPage section="player" /> },
    ],
  },
]);
