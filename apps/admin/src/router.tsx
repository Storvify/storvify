import { createBrowserRouter } from 'react-router';
import { AdminLayout } from './routes/admin-layout';
import { ContactRequests } from './routes/contact-requests';
import { CustomerDetail, Customers } from './routes/customers';
import { ActionLogPage, GiftCards } from './routes/gift-cards';
import { Feedback } from './routes/feedback';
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
              { path: '/feedback', element: <Feedback /> },
              { path: '/contact-requests', element: <ContactRequests /> },
              { path: '/contact-requests/:id', element: <ContactRequests /> },
              { path: '/customers', element: <Customers /> },
              { path: '/customers/:id', element: <CustomerDetail /> },
              { path: '/gift-cards', element: <GiftCards /> },
              { path: '/gift-cards/:id', element: <GiftCards /> },
              { path: '/log', element: <ActionLogPage /> },
            ],
          },
        ],
      },
    ],
  },
]);
