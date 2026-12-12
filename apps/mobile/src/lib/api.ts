import { createApiClient } from '@storvify/api-client';
import Constants from 'expo-constants';
import { ENV } from 'varlock/env';
import { supabase } from './supabase';

// I dev er API_URL og APP_URL localhost, som kun virker i iOS-simulatoren. Telefonen og
// Android-emulatoren når api'en på den maskine, Metro kører på.
const devHost = __DEV__ ? Constants.expoConfig?.hostUri?.split(':')[0] : undefined;
const withDevHost = (url: string) => (devHost ? url.replace('localhost', devHost) : url);
const baseUrl = withDevHost(ENV.API_URL);

export const appUrl = withDevHost(ENV.APP_URL);

export const api = createApiClient({
  baseUrl,
  getToken: async () => (await supabase.auth.getSession()).data.session?.access_token,
});
