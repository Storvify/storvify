# STYLEGUIDE.md

Regler for klientkode i `apps/app`, `apps/web` og `apps/mobile`, som ikke står i
designsystemet. Farver, typografi, afstand og komponenternes udseende står i
designsystemet "Storvify - Designsystem" (artefakt på claude.ai), og
værdierne ligger i appens `index.css` (mobil læser dem fra
`packages/shared/src/tokens.ts`). Siger de to noget forskelligt, vinder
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
- Det samme gælder alt, man trykker på for at vælge eller skifte: chips,
  tabs, faneblade, segmenterede kontakter (fx Instagram/Facebook) og deres
  ramme. Valgt vises med en tonet flade eller `btn-primary`, ikke en kant,
  og rammen om en tab-række er en flade (`bg-base-200 p-1`) uden kant.
  Besluttet 7. dec. 2026.
- Et filter eller en sortering i en værktøjslinje over en liste er en
  knap, ikke et felt: ingen kant, og fladen er `bg-base-200` (i admin
  `!border-0 !bg-base-200`, fordi feltreglen i `index.css` ellers vinder).
- Felter i en formular (input, select, tekstfelt) har stadig en kant; det er
  kun knapper og vælgere, der ikke har.
- Fokusringen ved tastatur er ikke en kant og bliver. Sæt ikke `autoFocus` på
  en knap i en dialog, så ringen ikke ses, hver gang dialogen åbner med
  musen.

## Ikoner

- Alle ikoner kommer fra react-icons gennem appens `components/icons.tsx`.
  Ingen håndtegnede SVG-stier til ikoner.
- Lucide (`react-icons/lu`) med streg 1.8 er standarden. Afspil er det eneste
  udfyldte ikon.
- Mangler Lucide et ikon, bruges Tabler (`react-icons/tb`), som også er
  streg-ikoner. Fx spol 15 sekunder (`TbRewindBackward15`,
  `TbRewindForward15`), fordi Lucide ikke har ikoner med tal.
- I `apps/mobile` kommer ikonerne fra `lucide-react-native` (streg 1.8) og
  Apples logo fra `@expo/vector-icons`, begge gennem
  `src/components/icons.tsx`, fordi `react-icons` ikke virker i React Native.
  Googles farvede G er `assets/google.png` (1x, 2x, 3x), renderet fra
  `FcGoogle` i `react-icons/fc`, så det er samme logo som på web.

## Dele af en linje

- **Ingen prikker (·) som skilletegn.** Dele af en linje ("12 kapitler" og
  "140 sider", "Ordre 1042" og "Købt 3. dec.") skilles med luft med
  `Spaced` fra `components/ui/spaced.tsx`. Hver del er sin egen tekst i
  oversættelsesfilerne, ikke én tekst med en prik. Besluttet 4. dec. 2026.
- I tekst, der kun læses op (`aria-label`), skilles delene med komma.
- Hele sætninger skilles med punktum, ikke med luft.

## Indlæsning

- **S'et (splashen) vises kun, når appen starter:** første gang den åbnes i
  en fane og ved genindlæsning. Animationen kører altid færdig
  (`StartupSplash`).
- **Mellem siderne bruges den nye loader** (`PageLoader` fra
  `components/ui/loader.tsx`).
- En side, der venter på data, bruger `LoadingScreen` fra
  `components/ui/splash-screen.tsx`. Den vælger selv: S'et under opstarten,
  ellers loaderen. Brug ikke `SplashScreen` direkte.
- I en knap bruges stadig en lille spinner. Besluttet 27. nov. 2026.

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
- **Hjælpeark (?-knappen) er korte:** `HelpSheet` fra
  `components/book/help-sheet.tsx`, højst 3-4 punkter, en titel på højst 4
  ord og én sætning på ca. 15 ord pr. punkt. Forklar ikke det, siden selv
  viser (en knap, hvis navn siger, hvad den gør). Åbner arket af sig selv
  første gang, gives det en `seenKey`, så det huskes på enheden.

## Bevægelse i fremgang

- Fremgang tegnes roligt op, når den vises, og glider videre, når den ændrer
  sig: bjælker med `sv-fill`, daisyUI's `progress` med `sv-progress` og ringe
  med `sv-ring` (`index.css`). Tallet ved siden af står fast og tæller ikke op.
- Spørgsmålene i interviewet, optageren, læseren og betalingen har ingen
  bevægelse af den slags. Alt vises straks ved reduceret bevægelse.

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
- Teksten i afspilleren følger lyden som lyrics: den aktuelle sætning står i
  midten, og dens ord lyser op ét ad gangen, når de siges. Ordet, der siges,
  løfter sig 2 px (ikke ved reduceret bevægelse). Læste og kommende ord og
  sætninger er dæmpede (`primary-content/50`, kun stor tekst). Besluttet
  7. dec. 2026.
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
- Den åbne afspiller fylder hele skærmen, men indholdet (topbjælken med
  "Luk" og "Afslut", betjeningen og teksten) holder appens standardbredde
  som topmenuen: `max-w-[1440px]` med `px-6 lg:px-12 xl:px-24`.
- Bogsiden (`/books/:id/read`) har ingen menu og ingen bundmenu
  (`handle: { immersive: true }` på ruten, læst med `useImmersive`), kun en
  fast bjælke øverst med "Til biblioteket" i samme højde og bredde som appens
  topmenu. Den bliver stående, når man ruller gennem kapitlerne.
- Tidslinjen er `.sv-seek` i `index.css`, ikke daisyUI's `range`, som tegner
  fyldet forbi knappen.

## Lys og mørk visning

Appen har fire daisyUI-temaer i `index.css`: `storvify` (lys),
`storvify-dark`, `storvify-contrast` og `storvify-contrast-dark`. Brugeren
vælger System, Lys eller Mørk under Udseende i Indstillinger
(`ThemePicker`). Temaet er ikke en del af onboardingen; står enheden i mørk
visning og appen i lys, spørger et ark én gang på enheden, om
appen skal følge enheden (`DarkModeHint`, 26. dec. 2026), men først når
kontoen er en uge gammel. "Prøv nu" skifter med
det samme, og arket spørger så, om man vil beholde det. Valget gemmes i profilen
(`profiles.theme`) og spejles i localStorage (`storvify.theme`), så
`index.html` kan sætte temaet før appen er hentet. Logikken står i
`lib/theme.ts`. Besluttet 25. nov. 2026. Lys er standard, også på login,
til brugeren vælger andet (26. nov. 2026); kun System og Mørk gemmes på
enheden.

- Brug temaets farver (`bg-base-*`, `text-base-content`, `primary` osv.),
  aldrig faste hex- eller rgba-værdier. De ser forkerte ud i mørk.
- Skygger under menuer og bundark er `shadow-(--sv-shadow-menu)` og
  `shadow-(--sv-shadow-sheet)`, som har en mørk udgave.
- `primary` er bordeaux i lys og dæmpet creme i mørk. Afspilleren får klassen
  `sv-book`: den er bordeaux i lys, og i mørk temaets egen flade (`base-200`),
  så bogens omslag træder frem. På mobil er det `usePlayerTheme`. Besluttet
  27. dec. 2026.
- Bogomslag har bogens egen farve (`books.cover_color`), som er den samme i
  begge temaer: `sv-cover-${book.coverColor}` giver flade, tekst og ryg, og
  prikkerne er `bg-(--sv-dot-1)` og `bg-(--sv-dot-2)`.
- Kanten på et valgt kort (bogtype, emne, gave osv.) er `border-selected`,
  ikke `border-primary`. Den er bordeaux i lys og en dæmpet creme i mørk.
- En fremhævet boks på `bg-primary` (fx "Fortsæt hvor du slap" og "Sådan
  bliver bogen") får klassen `sv-panel`. I mørk bliver den appens egen flade
  med en tynd kant og en koral knap i stedet for creme. Med `sv-panel-light`
  gælder det også i lys (biblioteksboksen og boksen ved valg af bogtype).
- `dark:` gælder begge mørke temaer. Logoet er `<Logo>` fra
  `components/ui/logo.tsx`, der skifter til den mørke udgave.

## Mobil

- `apps/mobile` er styret med NativeWind og klasserne fra `tailwind.config.js`
  (samme rollenavne som daisyUI: `bg-base-100`, `text-base-content`,
  `bg-primary` osv.).
- Komponenterne ligger i `src/components/ui`. Al tekst kommer ind som props.
- Et ark er React Natives `Modal` med `presentationStyle="pageSheet"`: iOS
  giver træk ned for at lukke, og Androids tilbageknap lukker det. Modalen
  ligger uden for temaets `View` i roden, så arket sætter `themeVars` igen
  (`components/legal-sheet.tsx`).
- **Slår en handling fejl, vises det som en toast** (`ErrorToast` fra
  `components/ui/toast.tsx`): øverst, i 10 sekunder og med et kryds, så intet
  på siden flytter sig. Gælder også login. `Alert` på siden bruges kun, når
  indholdet mangler, eller når fejlen hører til optageren eller har sin egen
  knap ("Prøv igen", "Åbn indstillinger"). Hver `Modal`, der kan vise en
  toast, skal have sin egen `ToastHost`; `Sheet` har den. Besluttet
  26. dec. 2026.
- Oversigten over dem i begge temaer er `/dev/komponenter`
  (`storvify://dev/komponenter`), og den findes kun i development builds.
- `react-native-css-interop` er en direkte afhængighed af `apps/mobile`, fordi
  pnpm ikke hejser den, og NativeWinds JSX-runtime skal bruge den. Den skal
  opdateres sammen med `nativewind`.
