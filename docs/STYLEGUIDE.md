# STYLEGUIDE.md

Regler for klientkode i `apps/app` og `apps/web`, som ikke står i
designsystemet. Farver, typografi, afstand og komponenternes udseende står i
designsystemet "Storvify - Designsystem" (artefakt på claude.ai), og
værdierne ligger i appens `index.css`. Siger de to noget forskelligt, vinder
designsystemet, og den her fil rettes.

## Knapper

- **Knapper har aldrig en kant.** Ingen `btn-outline`, og ingen `border-*` på
  en `btn`. Det gælder alle apps, også admin. Besluttet 23. nov. 2026.
- En knap skiller sig ud med sin flade, ikke med en kant: `btn-primary` til
  den vigtigste handling, en blød flade uden kant til andre handlinger (i
  appen `btn border-0 bg-base-200 hover:bg-base-300`, i admin `softButton`
  fra `components/support-parts.tsx`), og `btn-ghost` til Annullér, Tilbage
  og andet, der skal fylde mindst.
- Reglen går forud for designsystemet, som stadig viser knapper med kant.
  Designsystemet skal rettes.
- Det samme gælder små vælgerknapper (chips): valgt vises med en tonet flade,
  ikke en kant.
- Felter (input, select, tekstfelt) har stadig en kant; det er kun knapper,
  der ikke har.

## Ikoner

- Alle ikoner kommer fra react-icons gennem appens `components/icons.tsx`.
  Ingen håndtegnede SVG-stier til ikoner.
- Lucide (`react-icons/lu`) med streg 1.8 er standarden. Afspil er det eneste
  udfyldte ikon.
- Mangler Lucide et ikon, bruges Tabler (`react-icons/tb`), som også er
  streg-ikoner. Fx spol 15 sekunder (`TbRewindBackward15`,
  `TbRewindForward15`), fordi Lucide ikke har ikoner med tal.

## Ark og modaler

En modal er et bundark på mobil og en dialog midt på skærmen fra `sm`
(afspilleren og menuerne fra `md`).

- **Træk ned for at lukke.** Alle ark og modaler kan trækkes ned for at lukke
  på mobil med `useDragToClose` fra `components/ui/drag-to-close.tsx`
  (bygget på `motion`). Spred `sheet` på arkets `motion.div` (eller
  `motion.form`/`motion.section`) og `handle` på det område, man trækker i.
- **Kun et langt træk lukker:** mindst 25 % af arkets højde og mindst 120 px.
  Hastigheden tæller ikke, så et hurtigt slag lukker ikke. Et kortere træk
  glider tilbage.
- **Først 16 px, så følger arket.** Arket står stille, til fingeren er
  flyttet 16 px nedad, så et tryk på en knap eller en lille bevægelse ikke
  flytter det. Grænsen for at lukke måles på hele fingerens vej, de 16 px
  med. Slippes fingeren over en knap efter et træk, trykkes knappen ikke.
- **Hvor man trækker:** i et ark med indhold, der ruller (dialoger, menuer),
  kun i toppen: håndtaget (`SheetHandle`) og evt. titlen. Afspilleren kan
  trækkes overalt (`anywhere`), undtagen på tidslinjen og i teksten, der
  ruller (`data-no-drag`). Håndtaget vises kun på mobil.
- **Der er altid en anden vej ud:** en luk-knap og Escape, og klik udenfor,
  hvor arket ikke fylder hele skærmen. Træk er en genvej, ikke den eneste
  måde.
- Arket lukker ved at glide ud af skærmen, og først derefter kaldes
  `onClose`. For en daisyUI-`<dialog>` er `onClose` `ref.current?.close()`,
  så dialogens egen `onClose` stadig kører.
- Åbning og lukning, der styres af CSS, må kun animere `translate` (fx
  `transition-[translate]`), ikke `transform`, som `motion` bruger til
  trækket.

## Afspilleren

- Afspilleren ligger i `AppLayout` (`components/player/`), så lyden fortsætter
  mellem siderne.
- På mobil står mini-playeren kun på bogsiden, nederst. På de andre sider er
  afspilleren en knap for sig selv nederst til højre ved siden af
  bundmenuen (`DockPlayer`), så menuen ikke flytter sig: en bordeaux pille i
  samme højde som menuen (52 px) med en lydbølge og en koral
  fremskridtslinje. Et tryk åbner afspilleren. Mini-playeren lægges aldrig
  oven på bundmenuen.
- Lydbølgen (`SoundWave`, `.sv-wave` i `index.css`) viser, at en bog er i
  gang: fem lige høje streger i tekstfarven, der rejser sig fra 30 % til
  100 % og falder igen efter hinanden fra venstre mod højre, roligt: 1,8 s pr.
  bølge, mens der spilles, og 3,6 s og dæmpet på pause. Stopper ved reduceret
  bevægelse. Den bruges i afspillerknappen og på det kapitel i bogsidens
  liste, der er i gang, i stedet for afspil-ikonet.
- "Afslut" øverst til højre i afspilleren (`stop`) stopper lyden og fjerner
  afspilleren helt, også knappen og mini-playeren. Pilen ned lukker kun arket.
- "Kapitler" i bunden af afspilleren lukker arket og går til kapitellisten
  på bogsiden (`/books/:id/read#kapitler`); bogsiden ruller selv derned. Lyden
  spiller videre.
- Lydstyrken (`VolumeButton`) er en pille med en højttaler og en skyder
  (`.sv-seek`), der altid står fremme og har fast bredde, så intet flytter
  sig. Den står ved siden af hastigheden, i afspilleren og i afspillerbaren
  på desktop. Et tryk på højttaleren slår lyden fra og til igen, som i
  Spotify; skyderen står i bund, mens lyden er slået fra, og trækkes den,
  tændes lyden. Ikonet følger niveauet (fuld, lav, slukket). På iOS kan siden
  ikke styre lydstyrken, så knappen vises ikke; der bruges telefonens knapper.
- På desktop står afspillerbaren i bunden på alle sider.
- Den åbne afspiller fylder skærmen i bordeaux, men indholdet (topbjælken med
  "Luk" og "Afslut", betjeningen og teksten) holder appens standardbredde
  som topmenuen: `max-w-[1440px]` med `px-6 lg:px-12 xl:px-24`.
- Bogsiden (`/books/:id/read`) har ingen menu og ingen bundmenu
  (`handle: { immersive: true }` på ruten, læst med `useImmersive`), kun en
  fast bjælke øverst med "Til biblioteket" i samme højde og bredde som appens
  topmenu. Den bliver stående, når man ruller gennem kapitlerne.
- Tidslinjen er `.sv-seek` i `index.css`, ikke daisyUI's `range`, som tegner
  fyldet forbi knappen.
