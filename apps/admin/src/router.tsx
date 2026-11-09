import { createBrowserRouter } from 'react-router';
import { AdminLayout } from './routes/admin-layout';
import { Login } from './routes/login';
import { Overview } from './routes/overview';
import { Questions } from './routes/questions';
import { RouteError } from './routes/route-error';

// Fejlsiden øverst fanger login; den i layoutet holder menuen synlig.
export const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      { path: '/login', element: <Login /> },
      {
        element: <AdminLayout />,
        children: [
          {
            errorElement: <RouteError inLayout />,
            children: [
              { index: true, element: <Overview /> },
              { path: '/questions', element: <Questions /> },
            ],
          },
        ],
      },
    ],
  },
]);
