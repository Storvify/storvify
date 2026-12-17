# Indstillinger i mobilappen

Besluttet 17. dec. 2026. Bygger oven på fundamentet (bogens stier, `Header`).

## Mål

Mobilen får de samme indstillinger som `apps/app` på mobilbredde: konto,
visning, udseende, privatliv og enheder. Alt gemmes i profilen og gælder både
i appen og på web.

## Ruter

| Sti | Skærm |
|-----|-------|
| `/settings` | Oversigt: konto, enheder, App (visning, udseende, privatliv), Log ud |
| `/settings/[section]` | Én sektion. Ukendt sektion sender til `/settings` |

Samme stier som web. Biblioteket har et tandhjul i toppen, der åbner `/settings`.

## Sektioner

- **Konto:** profilbillede (`expo-image-picker` + `expo-image-manipulator`,
  firkant på `AVATAR_SIZE` som JPEG, som `squareJpeg` på web), navn (ark nedefra)
  og sprog. Mail og adgangskode åbner web, til konto-flowene har skærmene til
  det. Slet konto har kun en plads, til det er besluttet.
- **Visning:** tekststørrelse og høj kontrast. "Vis teksten, mens jeg taler"
  er udeladt, fordi den kun er design på web.
- **Udseende:** System, Lys eller Mørk.
- **Privatliv:** analyse-samtykket.
- **Enheder:** sessionerne fra api'en, log én eller alle andre ud.

## Visningen virker i appen

Marc valgte, at profilens visning styrer mobilen, ikke kun web.

- `tokens.colors` har nu også `contrast` og `contrastDark` (samme værdier som
  `apps/app/src/index.css`; ret begge).
- `(app)/_layout` giver profilen til `DisplayProvider` og lægger temaets farver
  og StatusBar over app-skærmene. Før login, og indtil profilen er hentet,
  følger temaet telefonen.
- `useTheme()` giver palet, kontrast og tekstskala. `Text` ganger størrelse og
  linjehøjde med skalaen (1, 1,125 eller 1,25), og dæmpet tekst er 0,92 i
  høj kontrast, som `sv-muted` på web.

## Delt med web

`initials`, `since` og `deviceName` er flyttet til `@storvify/shared`, så web
og mobil bruger samme kode.

## Ikke testet

Ikke kørt på en enhed. Billedvalget kræver et nyt dev build (to nye native
pakker).
