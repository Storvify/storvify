import { createBrowserRouter } from 'react-router';
import { AppLayout } from './routes/app-layout';
import { BookPage } from './routes/book-page';
import { GiftRedeem } from './routes/gift-redeem';
import { Library } from './routes/library';
import { Login } from './routes/login';
import { Signup } from './routes/signup';
import { Start } from './routes/start';
import { StoryFlow } from './routes/story-flow';

export const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  { path: '/signup', element: <Signup /> },
  { path: '/gift/:code', element: <GiftRedeem /> },
  { path: '/books/create/:step?', element: <StoryFlow /> },
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Start /> },
      { path: '/library', element: <Library /> },
      { path: '/books/:id/interview', element: <BookPage section="interview" /> },
      { path: '/books/:id/edit', element: <BookPage section="editor" /> },
      { path: '/books/:id/read', element: <BookPage section="reader" /> },
      { path: '/books/:id/listen', element: <BookPage section="player" /> },
    ],
  },
]);
