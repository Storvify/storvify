import { createClient } from '@supabase/supabase-js';
import { ENV } from 'varlock/env';

export const supabase = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_PUBLISHABLE_KEY);

/** Supabase Auths mindstelængde for en adgangskode (sat i projektets indstillinger). */
export const PASSWORD_MIN_LENGTH = 6;
