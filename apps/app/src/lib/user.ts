import type { User } from '@supabase/supabase-js';

// Navnet kommer fra Google- eller Apple-login. Anonyme brugere har intet navn.
export function displayName(user: User): string | null {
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
