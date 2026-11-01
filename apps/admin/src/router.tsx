import { createBrowserRouter } from 'react-router';
import { AdminLayout } from './routes/admin-layout';
import { Login } from './routes/login';
import { Overview } from './routes/overview';

export const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  {
    element: <AdminLayout />,
    children: [{ index: true, element: <Overview /> }],
  },
]);
