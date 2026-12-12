import { Text as RNText, type TextProps } from 'react-native';

// Typografien fra designsystemet. Nunito kun i h1; al anden tekst i DM Sans.
// Aldrig løbende tekst under 16px: bodySm og label er til hjælpetekst og meta.
// h1 er 30px som apps/app på mobilbredde (text-3xl); desktopstørrelsen gælder ikke her.
// h2 og h3 er ligeledes mindre end tokens.text, fordi mobil følger apps/app's mobilstørrelser.
const variants = {
  h1: 'font-display text-[30px] leading-[36px] tracking-[-0.6px]',
  h2: 'font-sans text-[28px] leading-[34px] tracking-[-0.3px]',
  h3: 'font-sans-medium text-[24px] leading-[30px]',
  lead: 'font-sans text-[20px] leading-[32px]',
  body: 'font-sans text-[18px] leading-[29px]',
  bodySm: 'font-sans text-[15px] leading-[23px]',
  label: 'font-sans-medium text-[13px] leading-[18px] tracking-[1.5px] uppercase',
} as const;

export type TextVariant = keyof typeof variants;

// NativeWind afgør konflikter efter CSS-rækkefølge, ikke className-rækkefølge,
// så standardfarven må kun sættes, når kalderen ikke selv har valgt en tekstfarve.
const hasTextColor = /\btext-(base-content|primary-content|secondary-content|accent-content|neutral-content|error-content|error)\b/;

export function Text({
  variant = 'body',
  muted = false,
  className = '',
  ...props
}: TextProps & { variant?: TextVariant; muted?: boolean; className?: string }) {
  return (
    <RNText
      className={`${variants[variant]} ${hasTextColor.test(className) ? '' : 'text-base-content'} ${muted ? 'opacity-[0.72]' : ''} ${className}`}
      {...props}
    />
  );
}
