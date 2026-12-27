import { Text as RNText, type TextProps } from 'react-native';
import { useTheme } from '../../lib/theme';
import { useTablet } from '../../lib/tablet';

// Typografien fra designsystemet. Nunito kun i h1; al anden tekst i DM Sans.
// Aldrig løbende tekst under 16px: bodySm og label er til hjælpetekst og meta.
// h1 er 30px som apps/app på mobilbredde (text-3xl); desktopstørrelsen gælder ikke her.
// h2 og h3 er ligeledes mindre end tokens.text, fordi mobil følger apps/app's mobilstørrelser.
const variants = {
  h1: { className: 'font-display tracking-[-0.6px]', size: 30, line: 36 },
  h2: { className: 'font-sans tracking-[-0.3px]', size: 28, line: 34 },
  h3: { className: 'font-sans-medium', size: 24, line: 30 },
  lead: { className: 'font-sans', size: 20, line: 32 },
  body: { className: 'font-sans', size: 18, line: 29 },
  bodySm: { className: 'font-sans', size: 15, line: 23 },
  label: { className: 'font-sans-medium tracking-[1.5px] uppercase', size: 13, line: 18 },
} as const;

export type TextVariant = keyof typeof variants;

// NativeWind afgør konflikter efter CSS-rækkefølge, ikke className-rækkefølge,
// så standardfarven må kun sættes, når kalderen ikke selv har valgt en tekstfarve.
const hasTextColor = /\btext-(base-content|primary-content|secondary-content|accent-content|neutral-content|error-content|error)\b/;

// En egen størrelse (text-[19px], leading-[24px]) læses ud af className, fordi
// style ellers vinder over den, og fordi den også skal følge tekststørrelsen.
// md:text-[36px] gælder på en tablet.
const px = (className: string, kind: 'text' | 'leading' | 'md:text' | 'md:leading') => {
  const match = className.match(new RegExp(`(?:^|\\s)${kind}-\\[(\\d+(?:\\.\\d+)?)px\\]`));
  return match ? Number(match[1]) : undefined;
};

// Størrelsen ganges med tekststørrelsen fra indstillinger. Høj kontrast gør
// dæmpet tekst næsten fuldt dækkende, som sv-muted på web.
export function Text({
  variant = 'body',
  muted = false,
  className = '',
  style,
  ...props
}: TextProps & { variant?: TextVariant; muted?: boolean; className?: string }) {
  const { textScale, highContrast } = useTheme();
  const tablet = useTablet();
  const { className: font, ...standard } = variants[variant];
  const size = (tablet ? px(className, 'md:text') : undefined) ?? px(className, 'text') ?? standard.size;
  const line =
    (tablet ? px(className, 'md:leading') : undefined) ??
    px(className, 'leading') ??
    Math.round((size * standard.line) / standard.size);
  const opacity = highContrast ? 'opacity-[0.92]' : 'opacity-[0.72]';
  return (
    <RNText
      className={`${font} ${hasTextColor.test(className) ? '' : 'text-base-content'} ${muted ? opacity : ''} ${className}`}
      style={[{ fontSize: size * textScale, lineHeight: line * textScale }, style]}
      {...props}
    />
  );
}
