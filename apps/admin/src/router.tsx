import { createBrowserRouter } from 'react-router';
import { AdminLayout } from './routes/admin-layout';
import { Analytics } from './routes/analytics';
import { ContactRequests } from './routes/contact-requests';
import { CustomerDetail, Customers } from './routes/customers';
import { ActionLogPage, GiftCardDetail, GiftCards } from './routes/gift-cards';
import { Feedback } from './routes/feedback';
import { FollowUps } from './routes/follow-ups';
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
              { path: '/analytics', element: <Analytics /> },
              { path: '/questions', element: <Questions /> },
              { path: '/follow-ups', element: <FollowUps /> },
              { path: '/feedback', element: <Feedback /> },
              { path: '/contact-requests', element: <ContactRequests /> },
              { path: '/contact-requests/:id', element: <ContactRequests /> },
              { path: '/users', element: <Customers /> },
              { path: '/users/gift-cards', element: <GiftCards /> },
              { path: '/users/gift-cards/:id', element: <GiftCardDetail /> },
              { path: '/users/:id', element: <CustomerDetail /> },
              { path: '/log', element: <ActionLogPage /> },
            ],
          },
        ],
      },
    ],
  },
]);
