import { Image } from 'react-native';
import { useTheme } from '../../lib/theme';

// Den lyse udgave på cream, den mørke i mørkt tema (som apps/app/src/components/ui/logo.tsx).
// Cream er ensfarvet og til et foto, hvor farverne i de andre forsvinder (forsiden).
// Metro skal se filerne som statiske require-kald; billedtyperne har ingen modul-erklæring.
/* eslint-disable @typescript-eslint/no-require-imports */
const sources = {
  light: require('../../../assets/logo-lys.png'),
  dark: require('../../../assets/logo-mork.png'),
  cream: require('../../../assets/logo-cream.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

// Filernes mål. Bredden regnes ud fra højden, så logoet ikke får luft i siderne og flugter med indholdet.
const RATIO = 1422 / 424;

// `tone` vælger en udgave uafhængigt af temaet, fx cream oven på forsidens foto.
export function Logo({ height = 35, tone }: { height?: number; tone?: keyof typeof sources }) {
  const theme = useTheme();
  return (
    <Image
      source={sources[tone ?? theme.scheme]}
      accessibilityLabel="Storvify"
      resizeMode="contain"
      style={{ height, width: height * RATIO }}
    />
  );
}
