import { ApiClientProvider, ApiError } from '@storvify/api-client';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { I18nProvider } from './i18n/i18n';
import './index.css';
import { api } from './lib/api';
import { syncSignedInHint } from './lib/signed-in-hint';
import { supabase } from './lib/supabase';
import { router } from './router';

// 401 betyder, at api'en ikke kender sessionen længere, fx fordi enheden er
// logget ud fra Indstillinger på en anden enhed. Så logges der også ud her.
function signOutWhenRejected(error: Error) {
  if (error instanceof ApiError && error.status === 401) void supabase.auth.signOut({ scope: 'local' });
}

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: signOutWhenRejected }),
  mutationCache: new MutationCache({ onError: signOutWhenRejected }),
});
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
