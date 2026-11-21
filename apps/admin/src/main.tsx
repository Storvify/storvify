import { ApiClientProvider } from '@storvify/api-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import './index.css';
import { I18nProvider } from './i18n/i18n';
import { api, isTimeout } from './lib/api';
import { router } from './router';

// Et kald, der har ventet til timeout, prøves ikke igen: tre forsøg mere ville
// holde skeleton i over et minut. Andre fejl prøves 3 gange som standard.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: (failures, error) => !isTimeout(error) && failures < 3 },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ApiClientProvider client={api}>
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <RouterProvider router={router} />
        </I18nProvider>
      </QueryClientProvider>
    </ApiClientProvider>
  </StrictMode>,
);
