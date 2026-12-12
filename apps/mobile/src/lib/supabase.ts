import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { ENV } from 'varlock/env';
import { secureStorage } from './secure-storage';

export const supabase = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: secureStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    // PKCE, så Apple-login på Android kan bytte en kode til en session.
    flowType: 'pkce',
  },
});

// Tokenet fornyes kun, mens appen er i forgrunden (Supabases Expo-guide).
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
