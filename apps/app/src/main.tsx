import * as Sentry from '@sentry/react';
import './lib/sentry';
import { ApiClientProvider, ApiError, hasStatus, refused } from '@storvify/api-client';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { StartupSplash } from './components/ui/splash-screen';
import { I18nProvider } from './i18n/i18n';
import './index.css';
import { pruneDrafts } from './lib/answer-draft';
import { api } from './lib/api';
import { syncSignedInHint } from './lib/signed-in-hint';
import { captureSourcePost, sendSourcePost } from './lib/source-post';
import { supabase } from './lib/supabase';
import { pruneTextDrafts } from './lib/text-draft';
import { router } from './router';

// 401 betyder, at api'en ikke kender sessionen længere, fx fordi enheden er
// logget ud fra Indstillinger på en anden enhed. Så logges der også ud her.
function signOutWhenRejected(error: Error) {
  if (hasStatus(error, 401)) void supabase.auth.signOut({ scope: 'local' });
}

// Svarer serveren ikke, eller fejler den (5xx), prøves der igen i ca. 30
// sekunder, fx mens api'en starter i dev eller genstarter ved et deploy.
// Et nej fra api'en (refused, fx 404) prøves ikke igen.
const unavailable = (error: Error) => !(error instanceof ApiError) || error.status >= 500;

const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: signOutWhenRejected }),
  mutationCache: new MutationCache({ onError: signOutWhenRejected }),
  defaultOptions: {
    queries: {
      retry: (failures, error) => !refused(error) && failures < (unavailable(error) ? 8 : 3),
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 5000),
    },
  },
});
syncSignedInHint();
captureSourcePost();
// Kladder af optagede svar tilhører den, der er logget ind. Ved opstart, logud
// og skift af bruger ryddes de andres og de gamle (lib/answer-draft.ts).
supabase.auth.onAuthStateChange((_event, session) => {
  void pruneDrafts(session?.user.id ?? null);
  pruneTextDrafts(session?.user.id ?? null);
  // Opslaget, en ny bruger kom fra (lib/source-post.ts). Uden for callbacken,
  // så api-kaldet ikke venter på Supabase' egen lås.
  if (session) setTimeout(sendSourcePost);
});

// Fejl, som routerens fejlside fanger, når ellers ikke Sentry.
createRoot(document.getElementById('root')!, {
  onCaughtError: Sentry.reactErrorHandler(),
  onUncaughtError: Sentry.reactErrorHandler(),
}).render(
  <StrictMode>
    <ApiClientProvider client={api}>
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <RouterProvider router={router} />
          <StartupSplash />
        </I18nProvider>
      </QueryClientProvider>
    </ApiClientProvider>
  </StrictMode>,
);
