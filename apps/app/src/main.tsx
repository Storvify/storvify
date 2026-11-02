import { ApiClientProvider } from '@storvify/api-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { I18nProvider } from './i18n/i18n';
import './index.css';
import { api } from './lib/api';
import { syncSignedInHint } from './lib/signed-in-hint';
import { router } from './router';

const queryClient = new QueryClient();
syncSignedInHint();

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
