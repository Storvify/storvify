import { Image } from 'react-native';
import { useTheme } from '../../lib/theme';

// Den lyse udgave på cream, den mørke i mørkt tema (som apps/app/src/components/ui/logo.tsx).
// Metro skal se filerne som statiske require-kald; billedtyperne har ingen modul-erklæring.
/* eslint-disable @typescript-eslint/no-require-imports */
const sources = {
  light: require('../../../assets/logo-lys.png'),
  dark: require('../../../assets/logo-mork.png'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

// `scheme` er til en flade, der er mørk i begge temaer (forsiden).
export function Logo({ className = 'h-10 w-40', scheme }: { className?: string; scheme?: 'light' | 'dark' }) {
  const theme = useTheme();
  return <Image source={sources[scheme ?? theme.scheme]} accessibilityLabel="Storvify" resizeMode="contain" className={className} />;
}
