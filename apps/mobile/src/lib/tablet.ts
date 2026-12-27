import { useWindowDimensions } from 'react-native';

// Fra den bredde følger appen webbens tabletlayout. Samme grænse som md: i tailwind.config.js.
const TABLET = 700;

export function useTablet() {
  return useWindowDimensions().width >= TABLET;
}

/**
 * Luften i siderne på en tablet, så indholdet står i midten og højst er max
 * bredt, som webbens max-w. Bruges som style på både indholdet og bunden, så de
 * flugter. På en telefon er den undefined, og skærmens egen px gælder.
 */
export function usePageGutter(max = 880) {
  const { width } = useWindowDimensions();
  if (width < TABLET) return undefined;
  const side = Math.max(32, (width - max) / 2);
  // Hver side for sig: klassen px-4 bliver til dem og ville vinde over paddingHorizontal.
  return { paddingLeft: side, paddingRight: side };
}
