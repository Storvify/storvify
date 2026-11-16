import { useMatches } from 'react-router';

/**
 * Sider, hvor bogen fylder hele skærmen (bogsiden med afspilleren): uden
 * topbar og bundmenu. Siden har selv sin vej tilbage. Ruten sætter det med
 * `handle: { immersive: true }` i router.tsx.
 */
export function useImmersive(): boolean {
  return useMatches().some((match) => (match.handle as { immersive?: boolean } | undefined)?.immersive === true);
}
