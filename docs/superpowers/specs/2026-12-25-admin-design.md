# Admin: samme indhold, nyt design

Prøvet af i et testprojekt (`apps/admin-2`, fjernet igen) og flyttet til
`apps/admin`. Alt indhold, alle kald og alle regler er de samme som før; kun
design, navigation og bevægelse er nyt.
Designbeskrivelsen "Kurs" (en personlig planner) er forlægget. Den bestemmer
udtryk og adfærd, ikke indhold: vand, vaner, søvn, livshjul og parser er ikke med.

## Retning

Menuen bliver i venstre side og folder til ikoner. Farver, skrifter, størrelser,
hjørner og begge temaer er designsystemets. Fra
beskrivelsen kommer først og fremmest bevægelsen og forsidens opbygning.

- **Flader:** header, menu og alle kort bruger basefarverne i begge temaer, også dagskortet.
- **Signatur:** det klarede. En kø, der er tømt, bliver stående med flueben og
  streg over, og dagens ring bliver hel.

## Fra beskrivelsen til admin

| Beskrivelsen | Admin |
|---|---|
| Dagskort: dato, næste, dagens ring | Dato, næste opslag, og hvor mange af de seks køer der er tømt |
| Dagens plan med flueben | Venter på jer: henvendelser, refusioner, udkast, kommentarer, AI-meldinger, feedback |
| Bredt kort | Signups pr. uge |
| Små kort | Fra signup til betaling, besøgende, ugens opslag |
| Ugekalender med træk | Kalenderen over opslag: løft, mål, landing, Escape, tastatur, fortryd |

## Menuen

- 240 px åben, 72 px med kun ikoner. Foldes med knappen i topbaren, eller ved
  at klikke på eller trække i kanten. Valget huskes i browseren.
- Ikonerne står på samme plads hele vejen. Rækkerne beskæres i stedet for at
  blive smallere, så intet flyder om (`--rail` i `index.css`).
- Tallene følger kanten ind på ikonets hjørne, gruppens navn bliver til en
  streg, og det valgte punkt er ét felt, der glider mellem rækkerne.
- Foldet viser musen eller tastaturet punktets navn ved siden af ikonet.
- På mobil er menuen en skuffe fra venstre, der kan skubbes væk med fingeren.
- Sider, der hører sammen, er faner under titlen.

## Valgt fra, og hvorfor

- **Pille i topbaren, bundbar, egne farver ud fra én primærfarve:** menuen og
  designsystemet gælder.
- **Kant på knapper:** `docs/STYLEGUIDE.md` siger aldrig. Kun felter har kant.
- **Gradienter:** flader og grafer er ensfarvede.
- **Året der er gået, tal der tæller op ved indlæsning, støj:** siger intet om driften.

## Bevægelse

`src/lib/motion.ts` har varighed, easing og fjedre, og `index.css` har de samme
tal. Tryk svarer på 90 ms, det valgte punkt glider, og alt kan afbrydes midtvejs.
Intet bevæger sig i hvile. Med `prefers-reduced-motion` skifter det uden
bevægelse, og træk i kalenderen virker stadig.

Grafer tegnes, første gang de kan ses: søjler vokser fra grundlinjen, bjælker
(`Meter`) fyldes fra venstre, og ringene tegnes med uret. Tallene ved siden af
står der med det samme.

## Kontrol

Med opdigtede data, hver side ved 375, 768 og 1440 i begge temaer: ingen fejl i konsollen, intet
vandret rul, kontrast mindst 4,5. Træk prøvet med mus, tastatur og simuleret
berøring, ikke på en rigtig telefon.
