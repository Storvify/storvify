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

// Navnet fra Google- eller Apple-login. Bruges kun som forslag på /welcome.
export function providerName(user: User): string | null {
  const meta = user.user_metadata as { full_name?: string; name?: string };
  return (meta.full_name ?? meta.name)?.trim() || null;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}
