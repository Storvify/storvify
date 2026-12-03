import { useEffect, useId, useState } from 'react';
import { useI18n } from '../../i18n/i18n';

// Loaderen i appen, når man går videre og venter på data. Samme streg og
// farver som logoets S: en bue fra koral (forrest) til crimson (bagerst), med
// logoets to prikker efter halen, der drejer rundt. Splashen (SplashScreen)
// bruges kun ved første indlæsning; denne bruges alle andre steder.
//
//   <Loader />                 32 px, inline
//   <Loader size={20} />       fx i en knap
//   <PageLoader />             centreret på en hel side

const TOP = '#FF665E'; // koral
const BOT = '#C4234F'; // crimson
const DOT2 = '#DE3F4B'; // lille prik

// Et punkt på cirklen (centrum 24,24, radius 18) ved vinkel a i grader.
const on = (a: number) => {
  const r = (a * Math.PI) / 180;
  return { cx: +(24 + 18 * Math.cos(r)).toFixed(2), cy: +(24 + 18 * Math.sin(r)).toFixed(2) };
};

type Props = {
  size?: number;
  className?: string;
  // Sæt til false, når loaderen sidder i noget, der allerede siger, at der indlæses (fx en knap).
  label?: boolean;
};

export function Loader({ size = 32, className, label = true }: Props) {
  const { t } = useI18n();
  const id = useId();
  const g = `sv-loader-${id}`;

  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={`shrink-0 animate-spin [animation-duration:0.9s] motion-reduce:[animation-duration:2.4s] ${className ?? ''}`}
      role={label ? 'status' : undefined}
      aria-label={label ? t('splash.loading') : undefined}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <linearGradient id={g} gradientUnits="userSpaceOnUse" x1="10.84" y1="11.72" x2="42" y2="24">
          <stop offset="0" stopColor={TOP} />
          <stop offset="1" stopColor={BOT} />
        </linearGradient>
      </defs>
      {/* Buen går med uret fra 0° (halen) til 223° (hovedet), så hovedet fører, når den drejer. */}
      <path d="M 42 24 A 18 18 0 1 1 10.84 11.72" fill="none" stroke={`url(#${g})`} strokeWidth={7} strokeLinecap="round" />
      <circle {...on(-28)} r={3.6} fill={BOT} />
      <circle {...on(-52)} r={2.4} fill={DOT2} fillOpacity={0.8} />
    </svg>
  );
}

// Til en hel side, der venter på data. Loaderen kommer først frem efter
// SHOW_AFTER ms, så en side, der hentes hurtigt, bare skifter uden at blinke.
const SHOW_AFTER = 400;

export function PageLoader() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setShow(true), SHOW_AFTER);
    return () => clearTimeout(id);
  }, []);

  // Samme størrelse som S'et i splashen (88 px).
  return <main className="grid min-h-dvh place-items-center">{show && <Loader size={88} />}</main>;
}
