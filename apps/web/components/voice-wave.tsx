// Stemmebølgerne i toppen af forsiden: tre stemmer, der taler i hver sin takt
// (.sv-wave og .sv-voice i globals.css). Stregen holder sin tykkelse, selvom
// tegningen strækkes ud i skærmens bredde.
const voices = [
  {
    d: 'M0 100 C 120 100, 160 60, 220 60 C 300 60, 300 140, 380 140 C 470 140, 460 30, 560 30 C 660 30, 650 170, 760 170 C 860 170, 850 50, 950 50 C 1040 50, 1040 130, 1120 130 C 1200 130, 1210 85, 1290 85 C 1380 85, 1420 100, 1560 100',
    className: 'sv-voice stroke-primary/30',
  },
  {
    d: 'M0 110 C 140 110, 180 80, 240 80 C 320 80, 330 130, 400 130 C 480 130, 490 60, 580 60 C 670 60, 670 150, 770 150 C 870 150, 860 75, 960 75 C 1050 75, 1050 120, 1130 120 C 1210 120, 1230 105, 1300 105 C 1390 105, 1440 110, 1560 110',
    className: 'sv-voice sv-voice-2 stroke-secondary',
  },
  {
    d: 'M0 104 C 160 104, 200 92, 260 92 C 340 92, 350 118, 420 118 C 500 118, 510 82, 600 82 C 690 82, 690 128, 790 128 C 890 128, 880 90, 980 90 C 1070 90, 1070 112, 1150 112 C 1230 112, 1250 104, 1320 104 C 1410 104, 1460 104, 1560 104',
    className: 'sv-voice sv-voice-3 stroke-accent',
  },
];

export function VoiceWave({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`sv-wave pointer-events-none block w-[calc(100%+120px)] ${className}`}
      viewBox="0 0 1560 200"
      preserveAspectRatio="none"
      fill="none"
      strokeWidth="2.5"
    >
      {voices.map((voice) => (
        <path key={voice.d} {...voice} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}
