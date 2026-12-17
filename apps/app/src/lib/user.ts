import { useProfile } from '@storvify/api-client';
import type { User } from '@supabase/supabase-js';

// Navnet, brugeren har valgt på /welcome. Det er det, der vises overalt.
export function useDisplayName(user: User): string | null {
  return useProfile(user.id).data?.name ?? null;
}

// Profilbilledet fra indstillinger som signeret URL, eller null.
export function useAvatarUrl(user: User): string | null {
  return useProfile(user.id).data?.avatarUrl ?? null;
}
